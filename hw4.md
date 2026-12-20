# HW4：冰箱效期管家 類別圖、循序圖與活動圖

> 專題題目：冰箱效期管家　｜　展示網址：<https://refrigerator-app-chi.vercel.app>
>
> 組長：劉雨承　｜　組員：黃智偉、林紹評

本文件依照專案實際程式碼繪製，並對應 [hw3.md](./hw3.md) 的三個主要使用案例：

- UC-01 新增冰箱物品（含照片掃描有效期限、選擇放入者、雲端同步）
- UC-02 查看與篩選即期物品（含群組切換、舊版資料遷移、即時更新）
- UC-03 編輯或標記已吃完（含雲端同步）

---

## 一、UML 類別圖（Class Diagram）

本專案使用 React 函式元件與 JavaScript 模組撰寫，沒有使用 `class` 語法。類別圖以下列方式對應程式碼：

| 類別圖中的表示 | 對應的程式碼 |
| --- | --- |
| «component» 類別 | React 元件。`+` 屬性為元件接收的 props，`-` 屬性為元件內部的 state 或計算值，方法為元件內的事件處理函式 |
| «hook» 類別 | 自訂 React Hook（`src/hooks/`），`+` 為回傳給元件使用的值與函式 |
| «module» 類別 | `src/utils/`、`src/lib/` 下的工具模組，方法為匯出的函式（`-` 為模組內部未匯出的函式） |
| «external» 類別 | 外部套件或服務（tesseract.js、Supabase） |
| «enumeration» 類別 | 程式中固定的選項值 |
| 一般類別 | 資料結構（JavaScript 物件） |

類別數量較多，因此分成三張圖：資料模型、元件與狀態邏輯、工具模組與外部服務。

### 1-1 資料模型

```mermaid
classDiagram
    direction LR

    class AppData {
        +number version
        +string activeGroupId
        +Array~Group~ groups
    }

    class Group {
        +string id
        +string name
        +string inviteCode
        +Array~string~ members
        +Array~Item~ items
        +boolean cloud
    }

    class Item {
        +string id
        +string name
        +Category category
        +StorageLocation storage
        +number quantity
        +string expiryDate
        +string note
        +string owner
    }

    class Category {
        <<enumeration>>
        生鮮
        飲料
        零食
        冷凍
        其他
    }

    class StorageLocation {
        <<enumeration>>
        冷藏
        冷凍
        常溫
    }

    class ItemWithDays {
        +Item item
        +number days
    }

    class Status {
        +StatusKey key
        +string label
        +string bar
        +string text
    }

    class StatusKey {
        <<enumeration>>
        expired
        urgent
        soon
        safe
    }

    class ModalState {
        +Item item
    }

    class ItemForm {
        +string name
        +Category category
        +StorageLocation storage
        +number quantity
        +string expiryDate
        +string note
        +string owner
    }

    class FormErrors {
        +string name
        +string expiryDate
        +string quantity
    }

    class ScanState {
        +ScanStatus status
        +string stage
        +number progress
        +string date
    }

    class ScanStatus {
        <<enumeration>>
        idle
        loading
        success
        notFound
        error
    }

    class JoinResult {
        +JoinStatus status
        +Group group
        +AppData data
    }

    class JoinStatus {
        <<enumeration>>
        invalid
        already
        joined
        notFound
        notConfigured
    }

    class SyncNotice {
        +string tone
        +string text
    }

    AppData "1" *-- "1..*" Group : groups
    Group "1" *-- "0..*" Item : items
    Item --> Category
    Item --> StorageLocation
    ItemForm --> Category
    ItemForm --> StorageLocation
    ItemWithDays --> Item
    ModalState --> Item
    Status --> StatusKey
    ScanState --> ScanStatus
    JoinResult --> JoinStatus
    JoinResult --> Group
```

### 1-2 元件與狀態邏輯

```mermaid
classDiagram
    direction LR

    class App {
        <<component>>
        -AppData data
        -string filter
        -ModalState modal
        -boolean groupModalOpen
        -Group activeGroup
        -boolean showOwner
        -Array~ItemWithDays~ sortedItems
        -number expiredCount
        -number urgentCount
        -Object counts
        -setItems(updater) void
        -handleSwitchGroup(groupId) void
        -removeItem(id) void
        -changeQuantity(id, delta) void
        -handleSave(formData) void
        -handleCreateGroup(input) Promise
        -handleJoinGroup(code) Promise
        -handleAddMember(name) void
        -handleRemoveMember(name) void
        -handleRemoveGroup(groupId, mode) Promise
    }

    class AlertBanner {
        <<component>>
        +number expiredCount
        +number urgentCount
    }

    class CategoryTabs {
        <<component>>
        +string value
        +Object counts
        +onChange(name) void
    }

    class ItemCard {
        <<component>>
        +Item item
        +number days
        +boolean showOwner
        +onOpen() void
        +onChangeQuantity(delta) void
        +onRemove() void
    }

    class ItemModal {
        <<component>>
        +Item item
        +Array~string~ members
        +boolean showOwner
        -ItemForm form
        -FormErrors errors
        -Array~string~ ownerOptions
        +onClose() void
        +onSave(data) void
        -handleFileChange(event) void
        -handleSubmit(event) void
    }

    class ScanStatusView {
        <<component>>
        +ScanState scan
    }

    class ChipGroup {
        <<component>>
        +Array~string~ options
        +string value
        +onChange(option) void
    }

    class GroupModal {
        <<component>>
        +Group group
        -string tab
        +onCreate(input) Promise
        +onJoin(code) Promise
        +onAddMember(name) void
        +onRemoveMember(name) void
        +onRemoveGroup(groupId, mode) Promise
        +onClose() void
    }

    class MembersTab {
        <<component>>
        -string name
        -string error
        -handleAdd(event) void
    }

    class CreateTab {
        <<component>>
        -string name
        -string membersText
        -Object created
        -boolean submitting
        -handleSubmit(event) Promise
    }

    class JoinTab {
        <<component>>
        -string code
        -Object message
        -boolean submitting
        -handleSubmit(event) Promise
    }

    class LeaveTab {
        <<component>>
        -string pending
        -boolean busy
        -handleConfirm() Promise
    }

    class InviteCodeBox {
        <<component>>
        +string code
    }

    class ConfirmDialog {
        <<component>>
        +string title
        +string confirmLabel
        +boolean busy
        +onConfirm() void
        +onCancel() void
    }

    class useDateScan {
        <<hook>>
        +ScanState scan
        +boolean isScanning
        +start(file) Promise
    }

    class useCloudSync {
        <<hook>>
        +SyncNotice notice
        +sync(group, operation) void
        +clearNotice() void
        -refresh(groupId, inviteCode) Promise
    }

    App "1" *-- "1" AlertBanner : 渲染
    App "1" *-- "1" CategoryTabs : 渲染
    App "1" *-- "0..*" ItemCard : 渲染
    App "1" *-- "0..1" ItemModal : 渲染
    App "1" *-- "0..1" GroupModal : 渲染
    App ..> useCloudSync : 雲端同步

    ItemModal *-- ChipGroup : 分類／存放位置／放入者
    ItemModal *-- ScanStatusView : 掃描進度與結果
    ItemModal ..> useDateScan : 掃描日期

    GroupModal *-- MembersTab
    GroupModal *-- CreateTab
    GroupModal *-- JoinTab
    GroupModal *-- LeaveTab
    MembersTab *-- InviteCodeBox
    CreateTab *-- InviteCodeBox
    LeaveTab *-- "0..1" ConfirmDialog : 退出／刪除前確認
```

### 1-3 工具模組與外部服務

```mermaid
classDiagram
    direction LR

    class StorageUtil {
        <<module>>
        +string PERSONAL_GROUP_ID
        +string DEMO_INVITE_CODE
        +string SHARED_OWNER
        +loadData() AppData
        +saveData(data) void
        +createId() string
        +createInviteCode(existingCodes) string
        +normalizeInviteCode(code) string
        +createDemoGroup() Group
        -loadLegacyItems() Array~Item~
        -sanitizeGroup(group) Group
    }

    class GroupsUtil {
        <<module>>
        +getActiveGroup(data) Group
        +isMultiMember(group) boolean
        +switchGroup(data, groupId) AppData
        +createGroup(data, input) Object
        +joinGroup(data, code) JoinResult
        +addGroup(data, group) AppData
        +replaceGroup(data, group) AppData
        +removeGroup(data, groupId) AppData
        +addMember(data, groupId, name) AppData
        +removeMember(data, groupId, name) AppData
        +validateMemberName(name, members) string
        +parseMemberNames(text) Array~string~
    }

    class CloudUtil {
        <<module>>
        +boolean isCloudEnabled
        +createCloudGroup(input) Promise
        +fetchCloudGroup(code) Promise
        +deleteCloudGroup(code) Promise
        +addCloudMember(code, name) Promise
        +removeCloudMember(code, name) Promise
        +upsertCloudItem(code, item) Promise
        +changeCloudQuantity(code, itemId, delta) Promise
        +deleteCloudItem(code, itemId) Promise
        +subscribeCloudGroup(groupId, onChange) Function
        -rpc(fn, args) Promise
    }

    class SupabaseClient {
        <<module>>
        +boolean isCloudEnabled
        +Object supabase
    }

    class OcrUtil {
        <<module>>
        +scanExpiryDate(file, options) Promise
        -mostCommon(dates) string
    }

    class PreprocessUtil {
        <<module>>
        +Array VARIANTS
        +loadGrayImage(file) Promise
        +grayToCanvas(gray, width, height) Canvas
        +stretchContrast(gray) Array
        +binarize(gray) Array
        +boxBlur(gray, width, height, radius) Array
        +thickenDark(gray, width, height, radius) Array
    }

    class ParseDateUtil {
        <<module>>
        +findDates(text) Array
        +analyzeExpiryDate(text, today) Object
        +parseExpiryDate(text, today) string
        -normalize(text) string
        -fuzzyCandidates(text, today) Array
    }

    class DateUtil {
        <<module>>
        +addDaysFromToday(days) string
        +daysUntil(dateStr) number
        +displayDate(dateStr) string
    }

    class Constants {
        <<module>>
        +Array~string~ CATEGORIES
        +Array~string~ FILTERS
        +Array~string~ STORAGES
        +getStatus(days) Status
    }

    class ClipboardUtil {
        <<module>>
        +copyText(text) Promise
    }

    class Tesseract {
        <<external>>
        +createWorker(lang) Worker
    }

    class Supabase {
        <<external>>
        +rpc(fn, args) Promise
        +channel(topic) Channel
    }

    GroupsUtil ..> StorageUtil : 邀請碼與範例群組
    StorageUtil ..> DateUtil : 範例到期日
    CloudUtil ..> SupabaseClient : 連線
    SupabaseClient ..> Supabase : createClient
    OcrUtil ..> PreprocessUtil : 影像前處理
    OcrUtil ..> ParseDateUtil : 解析日期
    OcrUtil ..> Tesseract : 動態載入並辨識
```

> 圖 1-2 與圖 1-3 之間的相依關係：`App` 使用 `StorageUtil`、`GroupsUtil`、`CloudUtil`、`DateUtil`、`Constants`；`useCloudSync` 使用 `CloudUtil` 與 `GroupsUtil`；`useDateScan` 使用 `OcrUtil`；`ItemCard` 使用 `Constants` 與 `DateUtil`；`InviteCodeBox` 使用 `ClipboardUtil`。

### 類別與程式檔案對照

| 類別 | 程式檔案 | 說明 |
| --- | --- | --- |
| AppData、Group | `src/utils/storage.js` | 本機資料，存在 localStorage 的 `fridge-data-v2`；`cloud: true` 的群組為雲端群組的本機快取 |
| Item | `src/utils/storage.js`、`src/utils/cloud.js` | 一筆冰箱物品；`owner` 為放入者，只在多人群組使用 |
| ItemWithDays、ModalState | `src/App.jsx` | 排序結果（物品與剩餘天數）與新增／編輯視窗狀態 |
| Status、StatusKey | `src/utils/constants.js` | `getStatus(days)` 回傳的效期狀態、顯示文字與色條顏色 |
| ItemForm、FormErrors | `src/components/ItemModal.jsx` | 新增／編輯視窗的表單內容與驗證錯誤訊息 |
| ScanState | `src/hooks/useDateScan.js` | 掃描日期的狀態與進度 |
| JoinResult | `src/utils/groups.js`、`src/App.jsx` | 加入群組的結果，`notFound` 時再查詢雲端 |
| SyncNotice | `src/hooks/useCloudSync.js` | 顯示在畫面上方的同步錯誤或資訊提示 |
| App | `src/App.jsx` | 主畫面，持有全部群組資料並負責群組切換、排序、篩選、新增、編輯、刪除 |
| AlertBanner、CategoryTabs、ItemCard | `src/components/` | 警示橫幅、分類標籤、物品卡片（含放入者標籤） |
| ItemModal、ScanStatusView、ChipGroup | `src/components/ItemModal.jsx` | 新增／編輯視窗；ScanStatusView 對應程式中的 `ScanStatus` 元件 |
| GroupModal 與各分頁、InviteCodeBox | `src/components/GroupModal.jsx` | 群組管理：成員管理、建立、加入、退出／刪除 |
| ConfirmDialog | `src/components/ConfirmDialog.jsx` | 退出／刪除群組前的確認視窗 |
| useDateScan | `src/hooks/useDateScan.js` | 呼叫 OCR 並回報進度與結果 |
| useCloudSync | `src/hooks/useCloudSync.js` | 訂閱雲端群組、重新讀取、寫入失敗時重新載入 |
| StorageUtil | `src/utils/storage.js` | localStorage 存取、舊版資料遷移、範例資料、邀請碼 |
| GroupsUtil | `src/utils/groups.js` | 群組操作的純函式 |
| CloudUtil、SupabaseClient | `src/utils/cloud.js`、`src/lib/supabase.js` | Supabase RPC 呼叫、資料格式轉換、Realtime 訂閱 |
| OcrUtil、PreprocessUtil、ParseDateUtil | `src/utils/ocr.js`、`preprocess.js`、`parseDate.js` | 文字辨識、照片前處理、日期解析 |
| DateUtil、Constants、ClipboardUtil | `src/utils/date.js`、`constants.js`、`clipboard.js` | 日期計算、常數與效期判斷、複製邀請碼 |

---

## 二、UC-01 新增冰箱物品

### 2-1 循序圖

```mermaid
sequenceDiagram
    autonumber
    actor U as 使用者
    participant App as App（主畫面）
    participant M as ItemModal（新增視窗）
    participant Scan as useDateScan
    participant OCR as OcrUtil
    participant Sync as useCloudSync
    participant Cloud as CloudUtil
    participant SB as Supabase
    participant LS as localStorage

    U->>App: 點擊右下角懸浮 + 按鈕
    App->>App: setModal({ item: null })
    App->>M: 渲染 ItemModal（members, showOwner）
    M-->>U: 顯示新增視窗（生鮮、冷藏、數量 1、7 天後到期）

    U->>M: 輸入名稱，選擇分類、存放位置、數量

    opt 多人群組（成員超過 1 人）
        U->>M: 選擇放入者（預設「共用」）
    end

    opt 點擊「📷 掃描日期」
        U->>M: 拍照或選擇圖片
        M->>Scan: start(file)
        Scan-->>M: status = loading（停用送出按鈕）
        Scan->>OCR: scanExpiryDate(file, onProgress, signal)
        OCR->>OCR: loadGrayImage() 轉正、縮放、灰階
        loop 依序嘗試 4 種影像處理
            OCR->>OCR: variant.build() 產生處理後的圖片
            OCR->>OCR: worker.recognize() 辨識文字
            OCR-->>Scan: onProgress（階段與百分比）
            OCR->>OCR: analyzeExpiryDate(text)
            break 找到日期
                OCR-->>Scan: { date }
            end
        end
        alt 找到日期
            Scan->>M: onDetected(date) 填入有效期限
            M-->>U: 綠色提示「已自動填入辨識日期，請確認是否正確」
        else 找不到或辨識失敗
            Scan-->>M: status = notFound 或 error
            M-->>U: 橘色或紅色提示，保留原本的日期
        end
    end

    alt 點擊「新增」
        U->>M: 點擊「新增」
        M->>M: handleSubmit() 驗證欄位
        alt 驗證失敗
            M-->>U: 在欄位下方顯示錯誤訊息，視窗保持開啟
        else 驗證成功
            M->>App: onSave(formData)
            App->>App: createId()，setItems() 加入目前群組
            App->>App: setModal(null)
            Note over App: 重新渲染：計算剩餘天數、排序、統計警示與分類數量
            App-->>U: 關閉視窗，新物品出現在清單正確位置
            App->>LS: useEffect：saveData() 寫入 fridge-data-v2
            App->>Sync: sync(activeGroup, upsertCloudItem)
            alt 雲端群組
                Sync->>Cloud: upsertCloudItem(inviteCode, item)
                Cloud->>SB: rpc("upsert_item")
                SB->>SB: 觸發器 fridge_notify_change()
                SB-->>SB: 廣播 changed 給同群組其他裝置
                opt 寫入失敗
                    Cloud-->>Sync: 錯誤
                    Sync-->>U: 紅色提示「同步失敗，已重新載入雲端上的最新資料」
                    Sync->>Cloud: fetchCloudGroup(inviteCode)
                    Cloud-->>Sync: 雲端上的最新群組
                    Sync->>App: replaceGroup() 以雲端資料為準
                end
            else 個人冰箱或本機群組
                Note over Sync: 不寫入雲端
            end
        end
    else 點擊取消、×、背景或按 Esc
        U->>M: 取消操作
        M->>App: onClose()
        App->>App: setModal(null)
        App-->>U: 關閉視窗，清單不變
    end
```

### 2-2 活動圖

圖例：🟡 黃色為使用者動作，🔵 藍色為系統動作，🟣 紫色為雲端動作，菱形為判斷點。

```mermaid
flowchart TD
    START(("●"))
    A1["使用者點擊右下角 + 按鈕"]
    A2["系統開啟新增視窗<br/>帶入預設值：生鮮、冷藏、數量 1、7 天後到期"]
    A3["使用者輸入品項名稱"]
    A4["使用者選擇分類與存放位置"]
    DM{"目前是多人群組？"}
    A5["使用者選擇放入者（預設共用）"]
    A6["使用者設定數量"]
    DD{"如何設定有效期限？"}
    A7["使用者從日期選擇器選擇"]
    S1["使用者點擊掃描日期<br/>拍照或選擇圖片"]
    S2["系統顯示辨識日期中與進度<br/>並停用送出按鈕"]
    S3["系統轉正、縮放照片並轉為灰階"]
    S4["系統以下一種影像處理方式辨識文字"]
    SD1{"找到合理的日期？"}
    SD2{"還有其他處理方式？"}
    S5["系統自動填入日期並顯示綠色提示"]
    S6["系統顯示未能辨識的提示<br/>保留原本的日期"]
    A8["使用者確認日期，視需要手動微調"]
    A9["使用者輸入備註（選填）"]
    D1{"使用者的操作？"}
    V1["系統驗證表單"]
    V2{"名稱、期限、數量皆正確？"}
    ERR["系統在欄位下方顯示錯誤訊息"]
    B1["系統產生唯一 ID 並加入目前群組"]
    B2["系統重新排序並更新警示橫幅與分類數量"]
    B3["系統寫入 localStorage 並關閉視窗"]
    DC{"目前是雲端群組？"}
    C1["系統呼叫 upsert_item 寫入 Supabase"]
    DCO{"寫入成功？"}
    C2["資料庫廣播變動通知<br/>同群組其他裝置自動更新"]
    C3["系統顯示同步失敗提示<br/>並重新載入雲端資料"]
    CANCEL["系統關閉視窗，不儲存資料"]
    FINISH((("◉")))

    START --> A1 --> A2 --> A3 --> A4 --> DM
    DM -->|是| A5 --> A6
    DM -->|否| A6
    A6 --> DD
    DD -->|手動選擇| A7 --> A9
    DD -->|拍照掃描| S1 --> S2 --> S3 --> S4 --> SD1
    SD1 -->|是| S5 --> A8 --> A9
    SD1 -->|否| SD2
    SD2 -->|是| S4
    SD2 -->|否| S6 --> DD
    A9 --> D1
    D1 -->|"點擊「新增」"| V1 --> V2
    D1 -->|"取消／×／背景／Esc"| CANCEL --> FINISH
    V2 -->|否| ERR -->|"修正欄位"| A3
    V2 -->|是| B1 --> B2 --> B3 --> DC
    DC -->|否| FINISH
    DC -->|是| C1 --> DCO
    DCO -->|是| C2 --> FINISH
    DCO -->|否| C3 --> FINISH

    classDef user fill:#fef3c7,stroke:#d97706,color:#78350f
    classDef sys fill:#dbeafe,stroke:#2563eb,color:#1e3a8a
    classDef cloud fill:#ede9fe,stroke:#7c3aed,color:#4c1d95
    classDef warn fill:#fee2e2,stroke:#dc2626,color:#7f1d1d
    classDef dot fill:#1e293b,stroke:#1e293b,color:#ffffff

    class A1,A3,A4,A5,A6,A7,S1,A8,A9 user
    class A2,S2,S3,S4,S5,V1,B1,B2,B3,CANCEL sys
    class C1,C2 cloud
    class ERR,S6,C3 warn
    class START,FINISH dot
```

---

## 三、UC-02 查看與篩選即期物品

### 3-1 循序圖

```mermaid
sequenceDiagram
    autonumber
    actor U as 使用者
    participant App as App（主畫面）
    participant S as StorageUtil
    participant LS as localStorage
    participant Sync as useCloudSync
    participant Cloud as CloudUtil
    participant SB as Supabase
    actor O as 其他成員（其他手機）

    U->>App: 開啟網頁
    App->>S: loadData()
    S->>LS: getItem("fridge-data-v2")
    alt 有 v2 資料
        S->>S: sanitizeGroup() 濾掉壞資料、補上邀請碼
    else 沒有 v2 資料或格式損壞
        S->>LS: getItem("fridge-items-v1")
        alt 有舊版資料
            S->>S: 遷移舊物品到「個人冰箱」
        else 第一次使用
            S->>S: 建立個人冰箱（5 筆範例）與室友共用（3 筆範例）
        end
    end
    S-->>App: AppData（groups、activeGroupId）

    App->>App: getActiveGroup()，計算剩餘天數、排序、統計
    App-->>U: 顯示警示橫幅、分類標籤與物品卡片
    App->>LS: useEffect：saveData()

    opt 本機有雲端群組
        loop 每一個雲端群組
            Sync->>Cloud: subscribeCloudGroup(groupId)
            Cloud->>SB: 訂閱頻道 fridge-group-群組ID
            SB-->>Cloud: SUBSCRIBED
            Cloud->>Sync: onChange（補上離線期間的變動）
            Sync->>Cloud: fetchCloudGroup(inviteCode)
            Cloud->>SB: rpc("get_group")
            alt 查得到群組
                SB-->>Cloud: 群組與物品
                Cloud-->>Sync: Group
                Sync->>App: replaceGroup()
                App-->>U: 以雲端最新資料更新畫面
            else 群組已被刪除
                SB-->>Cloud: null
                Sync->>App: removeGroup()
                Sync-->>U: 提示「已被其他成員刪除」
            else 無法連線
                Sync-->>U: 提示「目前顯示的是上次同步的資料」
            end
        end
    end

    opt 使用者篩選分類
        U->>App: 點選分類標籤（例如生鮮）
        App->>App: setFilter("生鮮")，從 sortedItems 篩選（保持排序）
        App-->>U: 只顯示該分類，警示橫幅仍統計整個群組
    end

    opt 使用者切換群組
        U->>App: 從群組選單選擇其他群組
        App->>App: switchGroup()，分類回到「全部」
        App-->>U: 顯示該群組的物品、橫幅與分類數量
    end

    opt 其他成員修改物品或成員
        O->>SB: 寫入（rpc）
        SB->>SB: 觸發器 fridge_notify_change()
        SB-->>Cloud: broadcast changed
        Cloud->>Sync: onChange（合併 0.3 秒內的多次通知）
        Sync->>Cloud: fetchCloudGroup(inviteCode)
        Cloud->>SB: rpc("get_group")
        SB-->>Cloud: 最新群組與物品
        Cloud-->>Sync: Group
        Sync->>App: replaceGroup()
        App-->>U: 畫面自動更新
    end

    opt 使用者把 App 切到背景後再切回
        U->>App: visibilitychange（visible）
        App->>Sync: 重新讀取所有雲端群組
    end
```

### 3-2 活動圖

```mermaid
flowchart TD
    START(("●"))
    A1["使用者開啟網頁"]
    A2["系統讀取 localStorage"]
    D1{"本機資料狀態？"}
    A3["系統檢查並修正 v2 資料"]
    A4["系統將舊版物品遷移到個人冰箱"]
    A5["系統建立個人冰箱與室友共用<br/>並載入範例資料"]
    A6["系統選取上次使用的群組"]
    DC{"本機有雲端群組？"}
    C1["系統訂閱即時通知<br/>並讀取雲端最新資料"]
    DC2{"讀取結果？"}
    C2["系統更新本機快取"]
    C3["系統移除該群組並提示<br/>已被其他成員刪除"]
    C4["系統顯示上次同步的資料<br/>並提示無法連線"]
    A7["系統計算剩餘天數並依到期日排序"]
    A8["系統統計已過期與 3 天內到期的數量"]
    D2{"有已過期物品？"}
    D3{"有 3 天內到期物品？"}
    B1["顯示紅色警示橫幅"]
    B2["顯示橘色警示橫幅"]
    B3["不顯示警示橫幅"]
    A9["系統顯示分類標籤與各分類數量"]
    D4{"目前選擇的分類？"}
    A10["取全部物品"]
    A11["只取該分類物品（保持排序）"]
    D5{"清單有物品？"}
    A12["系統顯示卡片與效期色條<br/>多人群組另顯示放入者"]
    A13["系統顯示空白提示"]
    A14["使用者瀏覽清單，優先處理最上方的物品"]
    D6{"接下來發生什麼？"}
    E1["使用者點選分類標籤"]
    E2["使用者切換群組<br/>分類回到全部"]
    E3["系統收到即時通知或 App 切回前景<br/>重新讀取雲端群組"]
    TO3["進入 UC-03 編輯或標記已吃完"]
    FINISH((("◉")))

    START --> A1 --> A2 --> D1
    D1 -->|"有 v2 資料"| A3 --> A6
    D1 -->|"只有舊版資料"| A4 --> A6
    D1 -->|"沒有資料或損壞"| A5 --> A6
    A6 --> DC
    DC -->|否| A7
    DC -->|是| C1 --> DC2
    DC2 -->|成功| C2 --> A7
    DC2 -->|群組已刪除| C3 --> A7
    DC2 -->|無法連線| C4 --> A7
    A7 --> A8 --> D2
    D2 -->|是| B1 --> A9
    D2 -->|否| D3
    D3 -->|是| B2 --> A9
    D3 -->|否| B3 --> A9
    A9 --> D4
    D4 -->|全部| A10 --> D5
    D4 -->|"生鮮／飲料／零食／冷凍／其他"| A11 --> D5
    D5 -->|是| A12 --> A14
    D5 -->|否| A13 --> A14
    A14 --> D6
    D6 -->|"切換分類"| E1 --> D4
    D6 -->|"切換群組"| E2 --> A7
    D6 -->|"其他成員修改"| E3 --> DC2
    D6 -->|"點擊卡片或卡片按鈕"| TO3 --> FINISH
    D6 -->|"結束瀏覽"| FINISH

    classDef user fill:#fef3c7,stroke:#d97706,color:#78350f
    classDef sys fill:#dbeafe,stroke:#2563eb,color:#1e3a8a
    classDef cloud fill:#ede9fe,stroke:#7c3aed,color:#4c1d95
    classDef red fill:#fee2e2,stroke:#dc2626,color:#7f1d1d
    classDef orange fill:#ffedd5,stroke:#ea580c,color:#7c2d12
    classDef goto fill:#d1fae5,stroke:#059669,color:#064e3b
    classDef dot fill:#1e293b,stroke:#1e293b,color:#ffffff

    class A1,A14,E1,E2 user
    class A2,A3,A4,A5,A6,A7,A8,A9,A10,A11,A12,A13,B3 sys
    class C1,C2,E3 cloud
    class B1,C3,C4 red
    class B2 orange
    class TO3 goto
    class START,FINISH dot
```

---

## 四、UC-03 編輯或標記已吃完

### 4-1 循序圖

```mermaid
sequenceDiagram
    autonumber
    actor U as 使用者
    participant Card as ItemCard
    participant App as App（主畫面）
    participant M as ItemModal（編輯視窗）
    participant Sync as useCloudSync
    participant Cloud as CloudUtil
    participant SB as Supabase
    participant LS as localStorage

    alt 編輯物品資料
        U->>Card: 點擊物品卡片
        Card->>App: onOpen()
        App->>App: setModal({ item })
        App->>M: 渲染 ItemModal（item、members、showOwner）
        M-->>U: 顯示編輯視窗，帶入原有資料、備註與放入者
        U->>M: 修改欄位（可用掃描日期，流程同 UC-01）
        alt 點擊「儲存變更」
            U->>M: 點擊「儲存變更」
            M->>M: handleSubmit() 驗證欄位
            alt 驗證失敗
                M-->>U: 顯示錯誤訊息，視窗保持開啟
            else 驗證成功
                M->>App: onSave(formData)
                App->>App: setItems()（以 id 找到物品並合併新資料）
                App->>App: setModal(null)
                App-->>U: 關閉視窗，依新期限重新排序
                App->>Sync: sync(activeGroup, upsertCloudItem)
            end
        else 點擊取消、×、背景或按 Esc
            M->>App: onClose()
            App-->>U: 關閉視窗，資料不變
        end

    else 快速調整數量（− 或 +）
        U->>Card: 點擊 − 或 +
        Card->>Card: stopPropagation()（不開啟編輯視窗）
        Card->>App: onChangeQuantity(−1 或 +1)
        App->>App: changeQuantity()：加減後濾除數量為 0 的物品
        App-->>U: 卡片顯示新數量，或數量為 0 時移除
        App->>Sync: sync(activeGroup, changeCloudQuantity)

    else 標記已吃完
        U->>Card: 點擊「已吃完」按鈕
        Card->>Card: stopPropagation()（不開啟編輯視窗）
        Card->>App: onRemove()
        App->>App: removeItem(id)
        App-->>U: 該物品立即從清單移除
        App->>Sync: sync(activeGroup, deleteCloudItem)
    end

    Note over App,LS: 重新渲染後 useEffect 自動儲存
    App->>LS: saveData() 寫入 fridge-data-v2

    opt 目前是雲端群組
        Sync->>Cloud: upsertCloudItem / changeCloudQuantity / deleteCloudItem
        Cloud->>SB: rpc("upsert_item" / "change_item_quantity" / "delete_item")
        Note over SB: 數量在資料庫端加減，減到 0 自動刪除
        SB->>SB: 觸發器 fridge_notify_change()
        SB-->>SB: 廣播 changed，同群組其他裝置自動更新
        opt 寫入失敗
            Cloud-->>Sync: 錯誤
            Sync-->>U: 紅色提示「同步失敗，已重新載入雲端上的最新資料」
            Sync->>Cloud: fetchCloudGroup(inviteCode)
            Cloud-->>Sync: 雲端上的最新群組
            Sync->>App: replaceGroup()
        end
    end
```

### 4-2 活動圖

```mermaid
flowchart TD
    START(("●"))
    A0["使用者在清單中找到要處理的物品"]
    D0{"使用者點擊的位置？"}

    E1["系統開啟編輯視窗<br/>帶入原有資料、備註與放入者"]
    E2["使用者修改欄位<br/>（可用掃描日期，同 UC-01）"]
    ED1{"使用者的操作？"}
    E3["系統驗證表單"]
    ED2{"驗證通過？"}
    E4["系統顯示錯誤訊息"]
    E5["系統以新資料更新該物品"]
    E6["系統關閉視窗，不儲存修改"]

    Q1["系統阻止事件冒泡<br/>（不開啟編輯視窗）"]
    QD1{"點擊 − 或 +？"}
    Q2["系統將數量加 1"]
    Q3["系統將數量減 1"]
    QD2{"數量等於 0？"}
    Q4["系統更新卡片上的數量"]

    R1["系統阻止事件冒泡<br/>（不開啟編輯視窗）"]
    R2["系統從清單移除該物品<br/>（不跳出確認、無法復原）"]

    S1["系統重新計算剩餘天數並排序"]
    S2["系統更新警示橫幅與分類數量"]
    S3["系統寫入 localStorage"]
    DC{"目前是雲端群組？"}
    C1["系統呼叫對應的雲端函式<br/>數量以加減量送到資料庫計算"]
    DCO{"寫入成功？"}
    C2["資料庫廣播變動通知<br/>同群組其他裝置自動更新"]
    C3["系統顯示同步失敗提示<br/>並重新載入雲端資料"]
    DE{"清單是否已空？"}
    S4["系統顯示空白提示"]
    S5["系統顯示更新後的清單"]
    FINISH((("◉")))

    START --> A0 --> D0
    D0 -->|"卡片本身"| E1
    D0 -->|"− / + 按鈕"| Q1
    D0 -->|"已吃完按鈕"| R1

    E1 --> E2 --> ED1
    ED1 -->|"儲存變更"| E3 --> ED2
    ED1 -->|"取消／×／背景／Esc"| E6 --> FINISH
    ED2 -->|否| E4 -->|"修正欄位"| E2
    ED2 -->|是| E5 --> S1

    Q1 --> QD1
    QD1 -->|"+"| Q2 --> Q4
    QD1 -->|"−"| Q3 --> QD2
    QD2 -->|否| Q4
    QD2 -->|是| R2
    Q4 --> S1

    R1 --> R2 --> S1

    S1 --> S2 --> S3 --> DC
    DC -->|否| DE
    DC -->|是| C1 --> DCO
    DCO -->|是| C2 --> DE
    DCO -->|否| C3 --> DE
    DE -->|是| S4 --> FINISH
    DE -->|否| S5 --> FINISH

    classDef user fill:#fef3c7,stroke:#d97706,color:#78350f
    classDef sys fill:#dbeafe,stroke:#2563eb,color:#1e3a8a
    classDef cloud fill:#ede9fe,stroke:#7c3aed,color:#4c1d95
    classDef warn fill:#fee2e2,stroke:#dc2626,color:#7f1d1d
    classDef dot fill:#1e293b,stroke:#1e293b,color:#ffffff

    class A0,E2 user
    class E1,E3,E5,E6,Q1,Q2,Q3,Q4,R1,S1,S2,S3,S4,S5 sys
    class C1,C2 cloud
    class E4,R2,C3 warn
    class START,FINISH dot
```
