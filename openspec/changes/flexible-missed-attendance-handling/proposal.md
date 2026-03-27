## Why

目前忘記打卡的處理高度依賴人工補正，規則僵硬且不一致，容易造成薪資結算爭議與管理負擔。需要在不降低稽核可信度的前提下，建立可配置、可追蹤、可審批的彈性流程，以支援不同部門與情境。

## What Changes

- 新增「忘記打卡補登」流程：員工可在限定時窗內提交補登申請，並提供原因與佐證。
- 新增彈性規則引擎：可設定免審額度、審批門檻、逾期處理與每月上限，支援全域與人員覆寫。
- 新增自動判定策略：依遲交天數、缺卡次數、是否連續發生等條件決定自動核准或送審。
- 新增稽核軌跡：完整記錄申請、規則命中、審批決策與最終工時調整結果。
- 調整打卡異常狀態顯示與通知，讓員工、主管與管理員能即時掌握待辦。

## Capabilities

### New Capabilities
- `missed-attendance-adjustment`: 定義忘記打卡補登的申請、規則判定、審批與稽核追蹤行為。

### Modified Capabilities
- `attendance-tracking`: 既有打卡規則從固定處理改為可配置處理，並新增缺卡狀態、補登結果與最終出勤計算整合規則。

## Impact

- Backend
  - `backend/src/routes/attendance.ts`: 擴充補登申請與審批相關 API。
  - `backend/src/routes/admin-settings.ts`: 增加忘記打卡彈性規則設定 API。
  - `backend/src/middleware/auth.ts`: 套用補登審批角色權限。
  - `backend/prisma/schema.prisma`: 新增補登申請、規則快照、稽核紀錄資料模型。
- Frontend
  - `frontend/src/pages/AttendancePage.tsx`: 新增缺卡提示與補登申請入口。
  - `frontend/src/pages/ApprovalsPage.tsx`: 新增補登審批任務。
  - `frontend/src/pages/RecordsPage.tsx`: 顯示補登後最終出勤結果與稽核資訊。
  - `frontend/src/lib/api.ts`: 擴充補登與規則管理 API client。
- Ops / Data
  - 需新增 Prisma migration 與 seed 預設規則。
  - 需評估通知事件（Email/站內）與報表欄位相容性。