# 缺勤管理系統

此專案為「可展示、可操作」的缺勤管理系統，涵蓋打卡、請假、加班、簽核與管理設定流程，並已做過多輪 UI/UX 優化與測試。

## 技術棧

- 前端：React + TypeScript + Vite
- 後端：Express + TypeScript + Prisma
- 資料庫：PostgreSQL
- 資料庫管理介面：pgAdmin
- 測試：Vitest（後端單元/整合）、Playwright（前端 E2E）
- 基礎設施：Docker Compose
- 規格管理：OpenSpec（`openspec/changes`、`openspec/specs`）

## 服務與連線位置

- 前端：http://localhost:5173
- 後端：http://localhost:4000
- 後端就緒檢查：http://localhost:4000/health/ready
- pgAdmin：http://localhost:5050
- Postgres：localhost:5433

## 快速啟動（Docker）

1. 複製環境變數檔：

```bash
cp .env.example .env
```

2. 啟動所有服務：

```bash
docker compose up -d --build
```

3. 初始化資料庫（首次）：

```bash
psql "postgresql://tms_user:tms_password@localhost:5433/tms" -f backend/prisma/migrations/0001_init/migration.sql
```

4. 載入預設資料：

```bash
cd backend
DATABASE_URL="postgresql://tms_user:tms_password@localhost:5433/tms?schema=public" npm run prisma:seed
```

5. 預設管理者帳號：

- Email：admin@company.local
- 密碼：ChangeMe123!

## 本機開發（不使用 Docker）

後端：

```bash
cd backend
npm install
npx prisma generate
npm run dev
```

前端：

```bash
cd frontend
npm install
npm run dev
```

## 測試與品質驗證

後端測試（Vitest）：

```bash
cd backend
npm test
```

前端打包檢查：

```bash
cd frontend
npm run build
```

前端端對端測試（Playwright）：

```bash
cd frontend
npm run e2e
```

## OpenSpec 工作流（規格與變更管理）

- 本專案使用 OpenSpec 管理需求、設計與任務。
- 主要目錄：
  - `openspec/changes`：各項變更提案與執行紀錄
  - `openspec/specs`：主規格文件
- 可先用以下指令確認 OpenSpec 設定：

```bash
openspec config profile
```

## API 重點

- Auth：/api/auth/login, /api/auth/request-password-reset, /api/auth/reset-password
- Admin Users：/api/admin/users
- Attendance：/api/attendance/clock-in, /api/attendance/clock-out, /api/attendance/history
- Leave：/api/leave, /api/leave/:id/approve, /api/leave/:id/reject
- Overtime：/api/overtime, /api/overtime/:id/approve, /api/overtime/:id/reject
- Delegations：/api/delegations

## 備註

- 目前通知採用後端 log 與 NotificationLog 資料表紀錄。
- 代理人可收到通知，但不因代理關係自動取得簽核權限。
- 本階段加班不自動轉補休。

## 上線安全基線

- 請將 `CORS_ALLOWED_ORIGINS` 設為正式前端網域（多網域可逗號分隔）。
- 正式環境請使用高強度 `JWT_SECRET`，並規劃輪替機制。
- 認證 API（`/api/auth/login`、`/api/auth/request-password-reset`、`/api/auth/reset-password`）已套用限流：
  - `AUTH_RATE_LIMIT_WINDOW_MS`
  - `AUTH_RATE_LIMIT_MAX`
- 後端已透過 Helmet 中介層補齊安全 HTTP Header。
