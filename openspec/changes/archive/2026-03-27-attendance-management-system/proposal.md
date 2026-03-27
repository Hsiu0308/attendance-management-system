## Why

公司需要一套可落地的出缺勤管理系統，以取代分散的紙本或訊息流程，降低人工作業錯誤並提升簽核透明度。此變更先以 MVP 上線核心流程，快速支援打卡、請假與加班申請、簽核與通知。

## What Changes

- 新增員工上下班打卡功能，支援上班打卡、下班打卡與當日出勤紀錄查詢。
- 新增角色權限模型，區分管理者與一般使用者。
- 新增管理者使用者管理功能，可新增、修改、刪除使用者。
- 新增使用者建立後的 Email 啟用流程，寄送首次登入重設密碼連結（不寄送明碼密碼）。
- 新增請假申請流程，含雙層簽核（主管 -> 管理者或 HR）。
- 新增加班申請流程，MVP 先提供申請與簽核，不含自動換算補休。
- 新增年假與補休申請與基本扣抵規則（不含年度結轉）。
- 新增代理人制度，MVP 僅提供代理人代收通知，不提供代簽。
- 新增 Email 通知事件，涵蓋帳號啟用、申請送出與簽核結果。
- 新增 Docker 開發部署方案，包含 React、Express、Postgres 與 pgAdmin。

## Capabilities

### New Capabilities
- attendance-tracking: 員工上下班打卡與出勤紀錄查詢能力。
- rbac-user-admin: 管理者與一般使用者權限控管，以及管理者使用者 CRUD。
- account-onboarding-email: 新增使用者後寄送首次登入重設密碼連結之啟用流程。
- leave-request-approval: 請假申請、年假與補休基本扣抵、雙層簽核流程。
- overtime-request-approval: 加班申請與雙層簽核流程（不含補休自動換算）。
- delegation-notification: 代理人代收通知機制。
- notification-email: 系統事件 Email 通知能力。
- docker-dev-platform: 以 Docker Compose 啟動前後端、資料庫與 pgAdmin 的開發平台。

### Modified Capabilities
- 無

## Impact

- Affected Systems: React 前端、Express 後端、Postgres 資料庫、SMTP Email 服務、Docker Compose 基礎設施。
- Affected APIs: 認證、打卡、使用者管理、請假申請、加班申請、簽核、通知相關 API。
- Affected Data Model: 使用者、角色、出勤紀錄、請假申請、加班申請、簽核節點、代理人設定、通知紀錄。
- Operational Impact: 需提供開發與測試用 SMTP 設定；pgAdmin 僅供開發環境使用。