import { useState } from "react";
import { NavLink, Outlet, useNavigate } from "react-router-dom";
import { clearAuthSession, getStoredUser } from "../lib/auth";

export default function Layout() {
  const navigate = useNavigate();
  const user = getStoredUser();
  const isAdmin = user?.role === "ADMIN";
  const [menuOpen, setMenuOpen] = useState(false);

  function closeMenu() {
    setMenuOpen(false);
  }

  function onLogout() {
    clearAuthSession();
    closeMenu();
    navigate("/login", { replace: true });
  }

  return (
    <div className="shell">
      <header className="mobile-topbar">
        <button className="menu-toggle" onClick={() => setMenuOpen((open) => !open)}>
          {menuOpen ? "關閉選單" : "開啟選單"}
        </button>
        <p className="mobile-title">Attendance</p>
      </header>

      {menuOpen ? <button className="mobile-overlay" onClick={closeMenu} aria-label="關閉側邊選單" /> : null}

      <aside className={`sidebar ${menuOpen ? "open" : ""}`}>
        <h2>Attendance</h2>
        <nav>
          <p className="nav-group-title">總覽區</p>
          <NavLink to="/" onClick={closeMenu}>
            儀表板
          </NavLink>

          <p className="nav-group-title">上班區</p>
          <NavLink to="/attendance" end onClick={closeMenu}>
            打卡
          </NavLink>
          <NavLink to="/attendance/missed" onClick={closeMenu}>
            補打卡
          </NavLink>
          <NavLink to="/records" end onClick={closeMenu}>
            紀錄中心
          </NavLink>

          <p className="nav-group-title">申請區</p>
          <NavLink to="/leave" onClick={closeMenu}>
            請假
          </NavLink>
          <NavLink to="/overtime" onClick={closeMenu}>
            加班
          </NavLink>

          <p className="nav-group-title">帳號區</p>
          <NavLink to="/account" onClick={closeMenu}>
            帳號功能
          </NavLink>

          {isAdmin ? (
            <>
              <p className="nav-group-title">管理區</p>
              <NavLink to="/approvals" onClick={closeMenu}>
                簽核待辦
              </NavLink>
              <NavLink to="/admin/users" onClick={closeMenu}>
                使用者管理
              </NavLink>
              <NavLink to="/records/admin" onClick={closeMenu}>
                管理紀錄
              </NavLink>
            </>
          ) : null}

          <p className="nav-group-title">帳號</p>
          <button type="button" className="sidebar-logout" onClick={onLogout}>
            登出重新登入
          </button>
        </nav>
      </aside>
      <main className="content">
        <Outlet />
      </main>
    </div>
  );
}
