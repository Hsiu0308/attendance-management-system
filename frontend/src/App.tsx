import { useEffect, useState } from "react";
import { Navigate, Route, Routes, useLocation } from "react-router-dom";
import api from "./lib/api";
import { clearAuthSession, getStoredToken, getStoredUser } from "./lib/auth";
import Layout from "./components/Layout";
import LoginPage from "./pages/LoginPage";
import ChangePasswordPage from "./pages/ChangePasswordPage";
import ResetPasswordPage from "./pages/ResetPasswordPage";
import DashboardPage from "./pages/DashboardPage";
import AttendancePage from "./pages/AttendancePage";
import MissedAttendancePage from "./pages/MissedAttendancePage";
import LeavePage from "./pages/LeavePage";
import OvertimePage from "./pages/OvertimePage";
import ApprovalsPage from "./pages/ApprovalsPage";
import AdminUsersPage from "./pages/AdminUsersPage";
import RecordsPage from "./pages/RecordsPage";
import AccountPage from "./pages/AccountPage";

function RequireAuth({ children }: { children: JSX.Element }) {
  const token = getStoredToken();
  const location = useLocation();
  const [user, setUser] = useState(() => getStoredUser());
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!token) {
      setLoading(false);
      return;
    }

    let cancelled = false;
    api
      .get("/api/account/profile")
      .then((response) => {
        if (cancelled) {
          return;
        }
        localStorage.setItem("user", JSON.stringify(response.data));
        setUser(response.data);
      })
      .catch(() => {
        if (cancelled) {
          return;
        }
        clearAuthSession();
        setUser(null);
      })
      .finally(() => {
        if (!cancelled) {
          setLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [token]);

  if (!token) {
    return <Navigate to="/login" replace />;
  }

  if (loading) {
    return <div />;
  }

  if (user?.mustChangePassword && location.pathname !== "/change-password") {
    return <Navigate to="/change-password" replace />;
  }

  return children;
}

function RequireAdmin({ children }: { children: JSX.Element }) {
  const user = getStoredUser();
  if (user?.role !== "ADMIN") {
    return <Navigate to="/" replace />;
  }
  return children;
}

export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<LoginPage />} />
      <Route path="/reset-password" element={<ResetPasswordPage />} />
      <Route
        path="/"
        element={
          <RequireAuth>
            <Layout />
          </RequireAuth>
        }
      >
        <Route index element={<DashboardPage />} />
        <Route path="attendance" element={<AttendancePage />} />
        <Route path="attendance/missed" element={<MissedAttendancePage />} />
        <Route path="leave" element={<LeavePage />} />
        <Route path="overtime" element={<OvertimePage />} />
        <Route
          path="approvals"
          element={
            <RequireAdmin>
              <ApprovalsPage />
            </RequireAdmin>
          }
        />
        <Route path="records" element={<RecordsPage scope="mine" />} />
        <Route
          path="records/admin"
          element={
            <RequireAdmin>
              <RecordsPage scope="admin" />
            </RequireAdmin>
          }
        />
        <Route path="account" element={<AccountPage />} />
        <Route path="change-password" element={<ChangePasswordPage />} />
        <Route path="account/change-password" element={<ChangePasswordPage />} />
        <Route path="account/reset-password" element={<ResetPasswordPage />} />
        <Route
          path="admin/users"
          element={
            <RequireAdmin>
              <AdminUsersPage />
            </RequireAdmin>
          }
        />
      </Route>
    </Routes>
  );
}
