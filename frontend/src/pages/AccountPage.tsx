import { Link } from "react-router-dom";

export default function AccountPage() {
  return (
    <div className="card">
      <h1>帳號區</h1>
      <p className="muted">帳號相關功能集中在這裡，先選擇功能再進入操作頁。</p>

      <div className="scenario-grid">
        <article className="scenario-card">
          <p className="label">Security</p>
          <h3>修改目前密碼</h3>
          <p className="muted">已登入狀態下，更新你的舊密碼為新密碼。</p>
          <Link className="quick-link" to="/account/change-password">
            前往修改密碼
          </Link>
        </article>

        <article className="scenario-card">
          <p className="label">Recovery</p>
          <h3>重設密碼</h3>
          <p className="muted">輸入重設 Token 與新密碼，完成密碼重設。</p>
          <Link className="quick-link" to="/account/reset-password">
            前往重設密碼
          </Link>
        </article>
      </div>
    </div>
  );
}
