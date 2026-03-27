## Context

本變更是從零建立出缺勤管理系統 MVP，技術棧為 React + Express + Postgres，並以 Docker Compose 一鍵啟動開發環境。需求涵蓋打卡、請假與加班申請、雙層簽核、管理者帳號管理與 Email 通知，且前後端皆採 TypeScript。

現況沒有既有系統可沿用，因此需要同時定義資料模型、權限邊界與流程狀態機，避免功能交錯導致後續擴充困難。

## Goals / Non-Goals

**Goals:**
- 提供可上線的 MVP 核心流程：打卡、請假/加班申請與簽核。
- 建立清楚的 RBAC：admin 與 user 兩種角色，並保留 approver 身分以部門關聯擴充。
- 實作新建使用者啟用流程：寄送首次登入重設密碼連結。
- 提供 Docker 開發部署能力，包含 Postgres 與 pgAdmin。
- 建立可測試、可追蹤的申請與簽核資料模型。

**Non-Goals:**
- 不實作地理圍欄或 IP 限制打卡。
- 不實作補休自動換算或年假結轉規則。
- 不實作代理人代簽。
- 不實作多通知渠道（LINE/Slack/推播）。
- 不實作原生行動 App。

## Decisions

1. 架構切分為 frontend、backend、database 三層，透過 Docker Compose 組合啟動。
- Why: 可降低開發環境落差，讓資料庫與 pgAdmin 版本一致。
- Alternative: 本機安裝資料庫與服務。
- Rejected because: 團隊機器環境差異大，重現成本高。

2. 後端採 Express + TypeScript + Prisma（或同級 ORM）管理 Postgres schema。
- Why: 型別一致性高，資料模型演進容易產生 migration。
- Alternative: 原生 SQL + Query Builder。
- Rejected because: 初期開發速度與型別可維護性較差。

3. 認證採 Email + 密碼，新增使用者後發送一次性重設密碼 token。
- Why: 避免明碼密碼傳遞，符合基本安全原則。
- Alternative: 發送臨時密碼。
- Rejected because: 密碼外洩風險較高。

4. 簽核模型採雙層流程定義，狀態以狀態機管理。
- Why: 可穩定支援主管 -> 管理者/HR 的固定流程，並保留未來可配置擴充點。
- Alternative: 單表以目前簽核人欄位即時覆寫。
- Rejected because: 稽核追蹤與歷史還原困難。

5. 代理人制度僅做通知轉送，不賦予簽核權限。
- Why: MVP 先降低權限風險與法遵疑慮。
- Alternative: 可代簽。
- Rejected because: 需要額外授權與責任追蹤機制。

6. 通知能力先統一走 Email 事件佇列介面。
- Why: 先解耦業務事件與具體寄信 provider，後續可擴充多渠道。
- Alternative: 在各 API handler 直接呼叫寄信。
- Rejected because: 耦合高且難以測試。

## Risks / Trade-offs

- [風險] 簽核規則可能因部門差異在 MVP 後快速膨脹。 -> Mitigation: 在資料模型保留流程模板欄位，先用固定模板啟動。
- [風險] 打卡未限制地點可能引發管理疑慮。 -> Mitigation: 在審計紀錄保留來源 IP 與裝置資訊，後續再引入地點策略。
- [風險] Email 通知可能受 SMTP 配置不穩定影響。 -> Mitigation: 提供重試機制與失敗紀錄表。
- [權衡] 先不做補休自動換算可縮短交付時間，但需人工管理換算邏輯。 -> Mitigation: 在下一階段獨立 change 補足。

## Migration Plan

1. 建立基礎資料表與 migration。
2. 建立預設角色與管理者種子資料。
3. 逐步上線 API（Auth -> User 管理 -> Attendance -> Leave/Overtime -> Approval）。
4. 前端分頁接入 API，先完成關鍵流程可用性。
5. 在 Docker Compose 內整合 pgAdmin 並限制為開發環境。
6. 若需回滾，依 migration down 還原 schema，並停用新功能路由。

## Open Questions

- 第二層簽核是否固定由管理者處理，或按部門映射 HR 群組？
- 年假與補休是否需要不同的扣抵優先順序？
- 是否需要月報表匯出作為 MVP 驗收項目？