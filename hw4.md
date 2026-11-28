# HW4：冰箱效期管家 類別圖、循序圖與活動圖

> 專題題目：冰箱效期管家　｜　展示網址：<https://refrigerator-app-chi.vercel.app>
>
> 組長：劉雨承　｜　組員：黃智偉、林紹評

本文件依照專案實際程式碼繪製，並對應 [hw3.md](./hw3.md) 的三個主要使用案例：

- UC-01 新增冰箱物品
- UC-02 查看與篩選即期物品
- UC-03 編輯或標記已吃完

---

## 一、UML 類別圖（Class Diagram）

本專案使用 React 函式元件與 JavaScript 模組撰寫，沒有使用 `class` 語法。類別圖以下列方式對應程式碼：

| 類別圖中的表示 | 對應的程式碼 |
| --- | --- |
| «component» 類別 | React 元件。`+` 屬性為元件接收的 props，`-` 屬性為元件內部的 state 或計算值，方法為元件內的事件處理函式 |
| «module» 類別 | `src/utils/` 下的工具模組，方法為匯出的函式（`-` 為模組內部未匯出的函式） |
| «enumeration» 類別 | 程式中固定的選項值（分類、存放位置、效期狀態） |
| 一般類別 | 資料結構（物品、表單、效期狀態等 JavaScript 物件） |

```mermaid
classDiagram
    direction LR

    %% ===== 資料結構 =====
    class Item {
        +string id
        +Category category
        +string name
        +StorageLocation storage
        +number quantity
        +string expiryDate
        +string note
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

    class ModalState {
        +Item item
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

    class ItemForm {
        +string name
        +Category category
        +StorageLocation storage
        +number quantity
        +string expiryDate
        +string note
    }

    class FormErrors {
        +string name
        +string expiryDate
        +string quantity
    }

    %% ===== React 元件 =====
    class App {
        <<component>>
        -Array~Item~ items
        -string filter
        -ModalState modal
        -Array~ItemWithDays~ sortedItems
        -Array~ItemWithDays~ visibleItems
        -number expiredCount
        -number urgentCount
        -Object counts
        -removeItem(id) void
        -changeQuantity(id, delta) void
        -handleSave(data) void
        -closeModal() void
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
        +onOpen() void
        +onChangeQuantity(delta) void
        +onRemove() void
        -stop(fn) Function
    }

    class ItemModal {
        <<component>>
        +Item item
        -ItemForm form
        -FormErrors errors
        +onClose() void
        +onSave(data) void
        -update(key, value) void
        -handleSubmit(event) void
    }

    class ChipGroup {
        <<component>>
        +Array~string~ options
        +string value
        +onChange(option) void
        +renderLabel(option) string
    }

    class Field {
        <<component>>
        +string label
        +string htmlFor
        +string error
    }

    %% ===== 工具模組 =====
    class StorageUtil {
        <<module>>
        -string STORAGE_KEY
        +createId() string
        -createSampleItems() Array~Item~
        +loadItems() Array~Item~
        +saveItems(items) void
    }

    class DateUtil {
        <<module>>
        +formatDate(date) string
        +addDaysFromToday(days) string
        -parseLocalDate(dateStr) Date
        +daysUntil(dateStr) number
        +displayDate(dateStr) string
    }

    class Constants {
        <<module>>
        +Array~string~ CATEGORIES
        +Array~string~ FILTERS
        +Array~string~ STORAGES
        +Object CATEGORY_ICONS
        +Object STORAGE_STYLES
        +getStatus(days) Status
    }

    %% ===== 關係 =====
    Item --> Category
    Item --> StorageLocation
    ItemForm --> Category
    ItemForm --> StorageLocation
    Status --> StatusKey
    ItemWithDays --> Item
    ModalState --> Item

    App "1" o-- "0..*" Item : 管理
    App "1" *-- "0..*" ItemWithDays : 排序結果
    App "1" *-- "0..1" ModalState : 視窗狀態
    App "1" *-- "1" AlertBanner : 渲染
    App "1" *-- "1" CategoryTabs : 渲染
    App "1" *-- "0..*" ItemCard : 渲染
    App "1" *-- "0..1" ItemModal : 渲染

    ItemModal *-- ItemForm
    ItemModal *-- FormErrors
    ItemModal "1" *-- "2" ChipGroup : 分類與存放位置
    ItemModal "1" *-- "6" Field : 表單欄位

    ItemCard --> Item : 顯示
    App ..> StorageUtil : 讀取與儲存
    App ..> DateUtil : 計算天數
    App ..> Constants : FILTERS
    ItemCard ..> Constants : getStatus
    ItemCard ..> DateUtil : displayDate
    CategoryTabs ..> Constants : FILTERS
    ItemModal ..> Constants : 選項與圖示
    ItemModal ..> DateUtil : 預設期限
    StorageUtil ..> DateUtil : 範例到期日
    StorageUtil ..> Item : 建立範例
    Constants ..> Status : 建立
```

### 類別與程式檔案對照

| 類別 | 程式檔案 | 說明 |
| --- | --- | --- |
| Item | `src/utils/storage.js`、`src/App.jsx` | 一筆冰箱物品，以 JSON 陣列存入 localStorage 的 `fridge-items-v1` |
| ItemWithDays | `src/App.jsx` | `sortedItems` 的元素，將物品與剩餘天數綁在一起，避免重複計算 |
| ModalState | `src/App.jsx` | `modal` 狀態：`null` 表示關閉，`{ item: null }` 表示新增，`{ item }` 表示編輯 |
| Status、StatusKey | `src/utils/constants.js` | `getStatus(days)` 回傳的效期狀態、顯示文字與色條顏色 |
| ItemForm、FormErrors | `src/components/ItemModal.jsx` | 新增／編輯視窗的表單內容與驗證錯誤訊息，FormErrors 的欄位只在驗證失敗時存在 |
| App | `src/App.jsx` | 主畫面，持有全部物品狀態並負責排序、篩選、新增、編輯、刪除 |
| AlertBanner | `src/components/AlertBanner.jsx` | 即期／過期警示橫幅，兩個數量皆為 0 時不顯示 |
| CategoryTabs | `src/components/CategoryTabs.jsx` | 分類篩選標籤列 |
| ItemCard | `src/components/ItemCard.jsx` | 物品卡片，含數量增減與「已吃完」按鈕 |
| ItemModal、ChipGroup、Field | `src/components/ItemModal.jsx` | 新增／編輯視窗與其內部子元件 |
| StorageUtil | `src/utils/storage.js` | localStorage 存取、ID 產生、範例資料 |
| DateUtil | `src/utils/date.js` | 日期格式化與剩餘天數計算（以當地時區計算） |
| Constants | `src/utils/constants.js` | 分類、存放位置、圖示、樣式與效期狀態判斷 |

---

## 二、UC-01 新增冰箱物品

### 2-1 循序圖

```mermaid
sequenceDiagram
    autonumber
    actor U as 使用者
    participant App as App（主畫面）
    participant M as ItemModal（新增視窗）
    participant D as DateUtil
    participant S as StorageUtil
    participant LS as localStorage

    U->>App: 點擊右下角懸浮 + 按鈕
    App->>App: setModal({ item: null })
    App->>M: 渲染 ItemModal（item = null）
    M->>D: addDaysFromToday(7)
    D-->>M: 7 天後的日期
    M-->>U: 顯示新增視窗（分類生鮮、冷藏、數量 1）

    loop 使用者填寫每個欄位
        U->>M: 輸入名稱、選分類與存放位置、數量、期限、備註
        M->>M: update(key, value)
    end

    alt 點擊「新增」
        U->>M: 點擊「新增」
        M->>M: handleSubmit() 驗證欄位
        alt 驗證失敗
            M->>M: setErrors(錯誤訊息)
            M-->>U: 在欄位下方顯示錯誤訊息，視窗保持開啟
        else 驗證成功
            M->>App: onSave(data)
            App->>S: createId()
            S-->>App: 新的唯一 ID
            App->>App: setItems([...prev, 新物品])
            App->>App: setModal(null)
            Note over App: 重新渲染：useMemo 重新計算 sortedItems
            loop 每一項物品
                App->>D: daysUntil(expiryDate)
                D-->>App: 剩餘天數
            end
            App->>App: 依剩餘天數與名稱排序，重新統計警示與分類數量
            App-->>U: 關閉視窗，新物品出現在清單正確位置
            Note over App,LS: useEffect 偵測 items 變更
            App->>S: saveItems(items)
            S->>LS: setItem("fridge-items-v1", JSON)
        end
    else 點擊取消、×、背景或按 Esc
        U->>M: 取消操作
        M->>App: onClose()
        App->>App: setModal(null)
        App-->>U: 關閉視窗，清單不變
    end
```

### 2-2 活動圖

圖例：🟡 黃色為使用者動作，🔵 藍色為系統動作，菱形為判斷點。

```mermaid
flowchart TD
    START(("●"))
    A1["使用者點擊右下角 + 按鈕"]
    A2["系統開啟新增視窗<br/>帶入預設值：生鮮、冷藏、數量 1、7 天後到期"]
    A3["使用者輸入品項名稱"]
    A4["使用者選擇分類與存放位置"]
    A5["使用者設定數量與有效期限"]
    A6["使用者輸入備註（選填）"]
    D1{"使用者的操作？"}
    A7["系統驗證表單"]
    D2{"品項名稱有填寫？"}
    D3{"有效期限有選擇？"}
    D4{"數量為 1 以上的整數？"}
    ERR["系統在欄位下方顯示錯誤訊息"]
    A8["系統產生唯一 ID 並將物品加入清單"]
    A9["系統重新計算剩餘天數並依到期日排序"]
    A10["系統更新警示橫幅與分類數量"]
    A11["系統將清單寫入 localStorage"]
    A12["系統關閉視窗，顯示更新後的清單"]
    CANCEL["系統關閉視窗，不儲存資料"]
    FINISH((("◉")))

    START --> A1 --> A2 --> A3 --> A4 --> A5 --> A6 --> D1
    D1 -->|"點擊「新增」"| A7
    D1 -->|"取消／×／背景／Esc"| CANCEL --> FINISH
    A7 --> D2
    D2 -->|否| ERR
    D2 -->|是| D3
    D3 -->|否| ERR
    D3 -->|是| D4
    D4 -->|否| ERR
    D4 -->|是| A8
    ERR -->|"修正欄位"| A3
    A8 --> A9 --> A10 --> A11 --> A12 --> FINISH

    classDef user fill:#fef3c7,stroke:#d97706,color:#78350f
    classDef sys fill:#dbeafe,stroke:#2563eb,color:#1e3a8a
    classDef warn fill:#fee2e2,stroke:#dc2626,color:#7f1d1d
    classDef dot fill:#1e293b,stroke:#1e293b,color:#ffffff

    class A1,A3,A4,A5,A6 user
    class A2,A7,A8,A9,A10,A11,A12,CANCEL sys
    class ERR warn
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
    participant D as DateUtil
    participant C as Constants
    participant B as AlertBanner
    participant T as CategoryTabs
    participant Card as ItemCard

    U->>App: 開啟網頁
    App->>S: loadItems()
    S->>LS: getItem("fridge-items-v1")
    LS-->>S: 原始資料

    alt 沒有資料（首次開啟）
        S->>S: createSampleItems()
        loop 5 筆範例資料
            S->>D: addDaysFromToday(offset)
            D-->>S: 到期日
            S->>S: createId()
        end
        S-->>App: 5 筆範例物品
    else 資料正常
        S->>S: JSON.parse(原始資料)
        S-->>App: 物品陣列
    else 讀取失敗或格式損壞
        S->>S: createSampleItems()
        S-->>App: 5 筆範例物品
    end

    loop 每一項物品
        App->>D: daysUntil(expiryDate)
        D-->>App: 剩餘天數
    end
    App->>App: 依剩餘天數由小到大排序，同一天依名稱排序
    App->>App: 統計 expiredCount、urgentCount 與各分類數量

    App->>B: 渲染（expiredCount, urgentCount）
    alt 有已過期或 3 天內到期的物品
        B-->>U: 顯示警示橫幅（紅色或橘色）與數量
    else 兩者皆為 0
        B-->>U: 不顯示橫幅
    end

    App->>T: 渲染（value = 全部, counts）
    T-->>U: 顯示分類標籤與各分類數量

    loop 每一項物品（依排序）
        App->>Card: 渲染（item, days）
        Card->>C: getStatus(days)
        C-->>Card: 狀態文字與色條顏色
        Card->>D: displayDate(expiryDate)
        D-->>Card: YYYY/MM/DD
        Card-->>U: 顯示物品卡片
    end

    Note over App,LS: 首次載入後 useEffect 執行一次儲存
    App->>S: saveItems(items)
    S->>LS: setItem("fridge-items-v1", JSON)

    opt 使用者篩選分類
        U->>T: 點選分類標籤（例如生鮮）
        T->>App: onChange("生鮮")
        App->>App: setFilter("生鮮")
        App->>App: 從 sortedItems 篩選出該分類（保持排序）
        T-->>U: 標籤切換為選取狀態
        alt 該分類有物品
            App->>Card: 只渲染該分類的卡片
            Card-->>U: 顯示篩選後的清單
        else 該分類沒有物品
            App-->>U: 顯示「「生鮮」目前沒有物品」空白提示
        end
        Note over B: 警示橫幅仍統計全部物品，不受篩選影響
    end
```

### 3-2 活動圖

```mermaid
flowchart TD
    START(("●"))
    A1["使用者開啟網頁"]
    A2["系統從 localStorage 讀取資料"]
    D1{"讀取結果？"}
    A3["系統產生 5 筆範例資料<br/>（到期日以今天推算）"]
    A4["系統解析已儲存的物品資料"]
    A5["系統計算每項物品的剩餘天數"]
    A6["系統依剩餘天數由近到遠排序<br/>同一天再依名稱排序"]
    A7["系統統計已過期與 3 天內到期的數量"]
    D2{"有已過期物品？"}
    D3{"有 3 天內到期物品？"}
    B1["顯示紅色警示橫幅"]
    B2["顯示橘色警示橫幅"]
    B3["不顯示警示橫幅"]
    A8["系統顯示分類標籤與各分類數量"]
    D4{"目前選擇的分類？"}
    A9["取全部物品"]
    A10["只取該分類物品<br/>（保持排序）"]
    D5{"清單有物品？"}
    A11["系統依效期狀態顯示卡片與色條<br/>紅：已過期／橘：3 天內<br/>黃：7 天內／綠：安全"]
    A12["系統顯示空白提示<br/>並提示點 + 新增"]
    A13["使用者瀏覽清單，優先處理最上方的物品"]
    D6{"使用者下一步？"}
    A14["使用者點選分類標籤"]
    TO3["進入 UC-03 編輯或標記已吃完"]
    FINISH((("◉")))

    START --> A1 --> A2 --> D1
    D1 -->|"沒有資料／讀取失敗"| A3 --> A5
    D1 -->|"有資料"| A4 --> A5
    A5 --> A6 --> A7 --> D2
    D2 -->|是| B1 --> A8
    D2 -->|否| D3
    D3 -->|是| B2 --> A8
    D3 -->|否| B3 --> A8
    A8 --> D4
    D4 -->|全部| A9 --> D5
    D4 -->|"生鮮／飲料／零食／冷凍／其他"| A10 --> D5
    D5 -->|是| A11 --> A13
    D5 -->|否| A12 --> A13
    A13 --> D6
    D6 -->|"切換分類"| A14 --> D4
    D6 -->|"點擊卡片或卡片按鈕"| TO3 --> FINISH
    D6 -->|"結束瀏覽"| FINISH

    classDef user fill:#fef3c7,stroke:#d97706,color:#78350f
    classDef sys fill:#dbeafe,stroke:#2563eb,color:#1e3a8a
    classDef red fill:#fee2e2,stroke:#dc2626,color:#7f1d1d
    classDef orange fill:#ffedd5,stroke:#ea580c,color:#7c2d12
    classDef goto fill:#d1fae5,stroke:#059669,color:#064e3b
    classDef dot fill:#1e293b,stroke:#1e293b,color:#ffffff

    class A1,A13,A14 user
    class A2,A3,A4,A5,A6,A7,A8,A9,A10,A11,A12,B3 sys
    class B1 red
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
    participant S as StorageUtil
    participant LS as localStorage

    alt 編輯物品資料
        U->>Card: 點擊物品卡片
        Card->>App: onOpen()
        App->>App: setModal({ item })
        App->>M: 渲染 ItemModal（item = 該物品）
        M-->>U: 顯示編輯視窗，帶入原有資料與備註
        loop 修改欄位
            U->>M: 修改名稱、分類、存放位置、數量、期限或備註
            M->>M: update(key, value)
        end
        alt 點擊「儲存變更」
            U->>M: 點擊「儲存變更」
            M->>M: handleSubmit() 驗證欄位
            alt 驗證失敗
                M-->>U: 顯示錯誤訊息，視窗保持開啟
            else 驗證成功
                M->>App: onSave(data)
                App->>App: setItems（以 id 找到物品並合併新資料）
                App->>App: setModal(null)
                App-->>U: 關閉視窗，依新期限重新排序清單
            end
        else 點擊取消、×、背景或按 Esc
            M->>App: onClose()
            App->>App: setModal(null)
            App-->>U: 關閉視窗，資料不變
        end

    else 快速調整數量（− 或 +）
        U->>Card: 點擊 − 或 +
        Card->>Card: stopPropagation()（不開啟編輯視窗）
        Card->>App: onChangeQuantity(−1 或 +1)
        App->>App: changeQuantity(id, delta)
        App->>App: 數量加減後，濾除數量為 0 的物品
        alt 調整後數量大於 0
            App-->>U: 卡片顯示新的數量
        else 調整後數量為 0
            App-->>U: 該物品自動從清單移除
        end

    else 標記已吃完
        U->>Card: 點擊「已吃完」按鈕
        Card->>Card: stopPropagation()（不開啟編輯視窗）
        Card->>App: onRemove()
        App->>App: removeItem(id)
        App-->>U: 該物品立即從清單移除
    end

    Note over App: 重新渲染：重新排序並更新警示橫幅與分類數量
    Note over App,LS: 若 items 有變更，useEffect 自動儲存
    App->>S: saveItems(items)
    S->>LS: setItem("fridge-items-v1", JSON)
```

### 4-2 活動圖

```mermaid
flowchart TD
    START(("●"))
    A0["使用者在清單中找到要處理的物品"]
    D0{"使用者點擊的位置？"}

    E1["系統開啟編輯視窗<br/>帶入原有資料與備註"]
    E2["使用者查看備註並修改欄位"]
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
    S3["系統將清單寫入 localStorage"]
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

    S1 --> S2 --> S3 --> DE
    DE -->|是| S4 --> FINISH
    DE -->|否| S5 --> FINISH

    classDef user fill:#fef3c7,stroke:#d97706,color:#78350f
    classDef sys fill:#dbeafe,stroke:#2563eb,color:#1e3a8a
    classDef warn fill:#fee2e2,stroke:#dc2626,color:#7f1d1d
    classDef dot fill:#1e293b,stroke:#1e293b,color:#ffffff

    class A0,E2 user
    class E1,E3,E5,E6,Q1,Q2,Q3,Q4,R1,S1,S2,S3,S4,S5 sys
    class E4,R2 warn
    class START,FINISH dot
```
