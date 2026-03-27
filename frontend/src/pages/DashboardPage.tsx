import { FormEvent, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import api from "../lib/api";

type Profile = {
  id: string;
  email: string;
  name: string;
  role: "ADMIN" | "USER";
  mustChangePassword: boolean;
};

type WorkHours = {
  workStart: string;
  workEnd: string;
};

export default function DashboardPage() {
  const [profile, setProfile] = useState<Profile | null>(null);
  const [workHours, setWorkHours] = useState<WorkHours>({ workStart: "09:00", workEnd: "18:00" });
  const [workMessage, setWorkMessage] = useState("");

  const isAdmin = profile?.role === "ADMIN";

  async function loadProfile() {
    const response = await api.get("/api/account/profile");
    setProfile(response.data);
    localStorage.setItem("user", JSON.stringify(response.data));
  }

  async function loadWorkHours() {
    if (!isAdmin) {
      return;
    }
    const response = await api.get("/api/admin/settings/work-hours");
    setWorkHours({
      workStart: response.data.workStart,
      workEnd: response.data.workEnd,
    });
  }

  useEffect(() => {
    void loadProfile();
  }, []);

  useEffect(() => {
    void loadWorkHours();
  }, [isAdmin]);

  async function onSaveWorkHours(event: FormEvent) {
    event.preventDefault();
    await api.put("/api/admin/settings/work-hours", workHours);
    setWorkMessage("上下班時間已更新");
  }

  return (
    <div className="dashboard-layout">
      <section className="card dashboard-hero">
        <p className="eyebrow">Portfolio Edition</p>
        <h1>儀表板</h1>
        <p className="muted">
          一站式管理打卡、申請與簽核流程。畫面已針對展示情境整理成可快速說明的資訊區塊。
        </p>
        {profile?.mustChangePassword ? <p className="error">你目前是首次登入，請先修改密碼。</p> : null}
      </section>

      <section className="card profile-panel">
        <h2>個人資料</h2>
        <div className="profile-grid">
          <div>
            <p className="label">姓名</p>
            <p className="value">{profile?.name ?? "-"}</p>
          </div>
          <div>
            <p className="label">Email</p>
            <p className="value">{profile?.email ?? "-"}</p>
          </div>
          <div>
            <p className="label">角色</p>
            <p className="value">{profile?.role ?? "-"}</p>
          </div>
          <div>
            <p className="label">目前狀態</p>
            <p className="value">{profile?.mustChangePassword ? "需先改密碼" : "可正常使用"}</p>
          </div>
        </div>
      </section>

      <section className="card showcase-panel">
        <h2>情境導覽卡</h2>
        <p className="muted">展示順序：先走一般使用者申請，再切管理者簽核，最後展示管理設定。</p>
        <div className="scenario-grid">
          <article className="scenario-card">
            <p className="label">Scenario 01</p>
            <h3>一般使用者打卡與請假</h3>
            <p className="muted">展示打卡回饋、遲到提醒與請假送單流程。</p>
            <Link className="quick-link" to="/attendance">
              前往打卡頁
            </Link>
          </article>

          <article className="scenario-card">
            <p className="label">Scenario 02</p>
            <h3>管理者簽核待辦</h3>
            <p className="muted">展示待辦統計、核准與駁回即時狀態更新。</p>
            <Link className="quick-link" to="/approvals">
              前往簽核待辦
            </Link>
          </article>

          <article className="scenario-card">
            <p className="label">Scenario 03</p>
            <h3>管理者維運設定</h3>
            <p className="muted">展示使用者管理、啟用停用與上下班時間調整。</p>
            <Link className="quick-link" to="/admin/users">
              前往使用者管理
            </Link>
          </article>
        </div>

        <h3>Demo 流程建議</h3>
        <ol className="demo-flow">
          <li>先用一般使用者登入，完成打卡與請假申請。</li>
          <li>切換到管理者，進入簽核待辦完成核准。</li>
          <li>到紀錄中心展示資料回寫與狀態一致性。</li>
          <li>最後展示使用者管理與工時設定，完整收尾。</li>
        </ol>
      </section>

      <section className="card settings-panel">
        <h2>帳號安全</h2>
        <p className="muted">密碼修改與重設功能已移至帳號區，點擊後再進入對應頁面操作。</p>
        <Link className="quick-link" to="/account">
          前往帳號區
        </Link>
      </section>

      {isAdmin ? (
        <section className="card settings-panel">
          <h2>管理設定：上下班時間</h2>
          <p className="muted">此設定會影響打卡遲到提醒判斷。</p>
          <form onSubmit={onSaveWorkHours}>
            <label>上班時間</label>
            <input
              type="time"
              value={workHours.workStart}
              onChange={(event) => setWorkHours((prev) => ({ ...prev, workStart: event.target.value }))}
            />
            <label>下班時間</label>
            <input
              type="time"
              value={workHours.workEnd}
              onChange={(event) => setWorkHours((prev) => ({ ...prev, workEnd: event.target.value }))}
            />
            <button type="submit">儲存設定</button>
          </form>
          {workMessage ? <p className="status-ok">{workMessage}</p> : null}
        </section>
      ) : null}
    </div>
  );
}
