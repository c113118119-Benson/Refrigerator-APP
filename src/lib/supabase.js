import { createClient } from '@supabase/supabase-js'

// createClient 需要專案根網址；若 .env 填的是 REST 端點（…/rest/v1/），自動去掉
const rawUrl = import.meta.env.VITE_SUPABASE_URL ?? ''
const url = rawUrl.trim().replace(/\/rest\/v1\/?$/, '').replace(/\/+$/, '')
const anonKey = (import.meta.env.VITE_SUPABASE_ANON_KEY ?? '').trim()

/** 是否已設定 Supabase；未設定時雲端群組功能停用，其他功能照常使用 */
export const isCloudEnabled = Boolean(url && anonKey)

export const supabase = isCloudEnabled
  ? createClient(url, anonKey, {
      // 本專案不使用登入功能
      auth: { persistSession: false, autoRefreshToken: false },
    })
  : null
