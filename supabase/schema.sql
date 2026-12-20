-- =====================================================================
-- 冰箱效期管家：群組共用冰箱的 Supabase 資料表、函式與即時同步設定
-- 使用方式：Supabase 後台 → SQL Editor → 貼上全部內容 → Run
--
-- 安全設計：
--   * 前端金鑰（anon / publishable）是公開的，因此資料表「不開放」直接讀寫，
--     避免任何人用金鑰列出所有群組與邀請碼。
--   * 所有操作都透過下方的函式（RPC）進行，且必須提供正確的邀請碼，
--     「知道邀請碼＝可以存取該群組」。
--   * 即時同步由資料庫觸發器送出「群組有變動」的通知（不含資料內容），
--     前端收到後再用邀請碼重新讀取。
-- =====================================================================

-- 產生邀請碼用的安全亂數（Supabase 通常已預先啟用）
create extension if not exists pgcrypto with schema extensions;

-- ⚠️ 會刪除既有的 groups / items 資料表（含資料）後重建。
--    若你的表已有資料要保留，請先備份或移除這兩行。
drop table if exists public.items cascade;
drop table if exists public.groups cascade;

-- ---------- 資料表 ----------
create table public.groups (
  id          uuid primary key default gen_random_uuid(),
  name        text not null check (char_length(name) between 1 and 20),
  invite_code text not null unique check (invite_code ~ '^[A-Z0-9]{3}-[A-Z0-9]{3}$'),
  members     text[] not null default '{}' check (cardinality(members) between 1 and 30),
  created_at  timestamptz not null default now()
);

create table public.items (
  id          text primary key,
  group_id    uuid not null references public.groups(id) on delete cascade,
  name        text not null check (char_length(name) between 1 and 40),
  category    text not null,
  storage     text not null,
  quantity    integer not null check (quantity >= 1),
  expiry_date date not null,
  note        text not null default '' check (char_length(note) <= 200),
  owner       text,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
create index items_group_id_idx on public.items(group_id);

-- 開啟 RLS 且不建立任何 policy：前端無法直接讀寫資料表，只能透過下方函式
alter table public.groups enable row level security;
alter table public.items  enable row level security;
revoke all on table public.groups, public.items from anon, authenticated;

-- ---------- 內部輔助函式 ----------
-- 邀請碼正規化：忽略大小寫與「-」，FRG-8K2 / frg8k2 / FRG 8K2 都視為相同
create or replace function public.fridge_normalize_code(p_code text)
returns text language sql immutable as $$
  select upper(regexp_replace(coalesce(p_code, ''), '[^A-Za-z0-9]', '', 'g'))
$$;

-- 以邀請碼取得群組 id；找不到時拋出 GROUP_NOT_FOUND
create or replace function public.fridge_group_id(p_code text)
returns uuid language plpgsql stable security definer set search_path = public as $$
declare gid uuid;
begin
  select id into gid from groups
  where replace(invite_code, '-', '') = fridge_normalize_code(p_code);
  if gid is null then raise exception 'GROUP_NOT_FOUND'; end if;
  return gid;
end $$;

-- 群組（含物品）轉為 JSON
create or replace function public.fridge_group_json(gid uuid)
returns json language sql stable security definer set search_path = public as $$
  select json_build_object(
    'id', g.id, 'name', g.name, 'invite_code', g.invite_code, 'members', g.members,
    'items', coalesce((
      select json_agg(json_build_object(
        'id', i.id, 'name', i.name, 'category', i.category, 'storage', i.storage,
        'quantity', i.quantity, 'expiry_date', i.expiry_date, 'note', i.note, 'owner', i.owner
      ) order by i.expiry_date, i.name)
      from items i where i.group_id = g.id
    ), '[]'::json)
  )
  from groups g where g.id = gid
$$;

-- ---------- 前端呼叫的函式（RPC） ----------

-- 建立群組：由伺服器產生不重複的 6 碼邀請碼（XXX-XXX，排除易混淆的 0/O、1/I/L）
create or replace function public.create_group(p_name text, p_members text[])
returns json language plpgsql security definer set search_path = public as $$
declare
  chars text := 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
  raw text;
  code text;
  gid uuid;
  v_members text[] := coalesce(p_members, '{}');
begin
  if cardinality(v_members) = 0 then v_members := array['我']; end if;
  loop
    raw := '';
    for k in 1..6 loop
      raw := raw || substr(chars, 1 + (get_byte(extensions.gen_random_bytes(1), 0) % length(chars)), 1);
    end loop;
    code := substr(raw, 1, 3) || '-' || substr(raw, 4, 3);
    -- FRG-8K2 保留給前端內建的展示群組
    exit when code <> 'FRG-8K2' and not exists (select 1 from groups where invite_code = code);
  end loop;

  insert into groups(name, invite_code, members) values (trim(p_name), code, v_members)
  returning id into gid;
  return fridge_group_json(gid);
end $$;

-- 以邀請碼讀取群組與物品；找不到回傳 null
create or replace function public.get_group(p_code text)
returns json language plpgsql stable security definer set search_path = public as $$
declare gid uuid;
begin
  select id into gid from groups
  where replace(invite_code, '-', '') = fridge_normalize_code(p_code);
  if gid is null then return null; end if;
  return fridge_group_json(gid);
end $$;

-- 新增或更新物品（同一個 id 只能更新自己群組的物品）
create or replace function public.upsert_item(p_code text, p_item jsonb)
returns void language plpgsql security definer set search_path = public as $$
declare gid uuid := fridge_group_id(p_code);
begin
  insert into items (id, group_id, name, category, storage, quantity, expiry_date, note, owner)
  values (
    p_item->>'id', gid, p_item->>'name', p_item->>'category', p_item->>'storage',
    (p_item->>'quantity')::int, (p_item->>'expiry_date')::date,
    coalesce(p_item->>'note', ''), p_item->>'owner'
  )
  on conflict (id) do update set
    name = excluded.name, category = excluded.category, storage = excluded.storage,
    quantity = excluded.quantity, expiry_date = excluded.expiry_date,
    note = excluded.note, owner = excluded.owner, updated_at = now()
  where items.group_id = gid;
end $$;

-- 數量加減（在資料庫端計算，多人同時操作不會互相覆蓋）；減到 0 自動刪除
create or replace function public.change_item_quantity(p_code text, p_item_id text, p_delta int)
returns void language plpgsql security definer set search_path = public as $$
declare gid uuid := fridge_group_id(p_code);
begin
  delete from items where id = p_item_id and group_id = gid and quantity + p_delta <= 0;
  update items set quantity = quantity + p_delta, updated_at = now()
  where id = p_item_id and group_id = gid and quantity + p_delta > 0;
end $$;

create or replace function public.delete_item(p_code text, p_item_id text)
returns void language plpgsql security definer set search_path = public as $$
begin
  delete from items where id = p_item_id and group_id = fridge_group_id(p_code);
end $$;

create or replace function public.add_member(p_code text, p_name text)
returns void language plpgsql security definer set search_path = public as $$
begin
  if char_length(trim(p_name)) not between 1 and 12 or trim(p_name) = '共用' then
    raise exception 'INVALID_MEMBER';
  end if;
  update groups set members = array_append(members, trim(p_name))
  where id = fridge_group_id(p_code) and not (trim(p_name) = any(members));
end $$;

-- 移除成員；群組至少保留 1 位成員
create or replace function public.remove_member(p_code text, p_name text)
returns void language plpgsql security definer set search_path = public as $$
begin
  update groups set members = array_remove(members, p_name)
  where id = fridge_group_id(p_code) and cardinality(members) > 1;
end $$;

-- 刪除群組（物品會一併刪除）
create or replace function public.delete_group(p_code text)
returns void language plpgsql security definer set search_path = public as $$
begin
  delete from groups where id = fridge_group_id(p_code);
end $$;

-- ---------- 即時同步：資料變動時廣播通知 ----------
-- 頻道名稱為 fridge-group-<群組 uuid>，只送出「有變動」的訊號，不含任何資料內容
create or replace function public.fridge_notify_change()
returns trigger language plpgsql security definer set search_path = public as $$
declare gid uuid;
begin
  if tg_table_name = 'groups' then
    gid := coalesce(new.id, old.id);
  else
    gid := coalesce(new.group_id, old.group_id);
  end if;
  perform realtime.send(
    jsonb_build_object('table', tg_table_name, 'op', tg_op),
    'changed',
    'fridge-group-' || gid::text,
    false -- 公開頻道：前端不需登入即可訂閱
  );
  return null;
end $$;

create trigger items_notify  after insert or update or delete on public.items
  for each row execute function public.fridge_notify_change();
create trigger groups_notify after update or delete on public.groups
  for each row execute function public.fridge_notify_change();

-- ---------- 權限：只開放 RPC 函式給前端 ----------
-- 內部輔助函式不對外開放（Postgres 預設允許所有人執行函式，需明確收回）
revoke execute on function
  public.fridge_normalize_code(text),
  public.fridge_group_id(text),
  public.fridge_group_json(uuid),
  public.fridge_notify_change()
from public, anon, authenticated;

grant execute on function
  public.create_group(text, text[]),
  public.get_group(text),
  public.upsert_item(text, jsonb),
  public.change_item_quantity(text, text, int),
  public.delete_item(text, text),
  public.add_member(text, text),
  public.remove_member(text, text),
  public.delete_group(text)
to anon, authenticated;
