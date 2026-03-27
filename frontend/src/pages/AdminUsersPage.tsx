import { FormEvent, useEffect, useState } from "react";
import api from "../lib/api";
import { getApiErrorMessage } from "../lib/feedback";

type User = {
  id: string;
  email: string;
  name: string;
  role: "ADMIN" | "USER";
  isActive: boolean;
  workStart: string;
  workEnd: string;
  hasCustomWorkHours: boolean;
};

export default function AdminUsersPage() {
  const [users, setUsers] = useState<User[]>([]);
  const [email, setEmail] = useState("");
  const [name, setName] = useState("");
  const [role, setRole] = useState<"ADMIN" | "USER">("USER");
  const [initialPassword, setInitialPassword] = useState("");
  const [resetToken, setResetToken] = useState("");
  const [resetUrl, setResetUrl] = useState("");
  const [onboardingToken, setOnboardingToken] = useState("");
  const [onboardingUrl, setOnboardingUrl] = useState("");
  const [temporaryPassword, setTemporaryPassword] = useState("");
  const [workHoursDrafts, setWorkHoursDrafts] = useState<Record<string, { workStart: string; workEnd: string }>>({});
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  async function loadUsers() {
    const response = await api.get("/api/admin/users");
    const nextUsers = response.data as User[];
    setUsers(nextUsers);
    const nextDrafts: Record<string, { workStart: string; workEnd: string }> = {};
    for (const user of nextUsers) {
      nextDrafts[user.id] = {
        workStart: user.workStart,
        workEnd: user.workEnd,
      };
    }
    setWorkHoursDrafts(nextDrafts);
  }

  useEffect(() => {
    loadUsers();
  }, []);

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    setError("");
    setMessage("");
    const payload: {
      email: string;
      name: string;
      role: "ADMIN" | "USER";
      initialPassword?: string;
    } = { email, name, role };
    if (initialPassword.trim()) {
      payload.initialPassword = initialPassword.trim();
    }

    try {
      const response = await api.post("/api/admin/users", payload);
      setResetToken("");
      setResetUrl("");
      setOnboardingToken(response.data.onboardingResetToken ?? "");
      setOnboardingUrl(response.data.onboardingResetUrl ?? "");
      setTemporaryPassword(response.data.temporaryPassword ?? "");
      setEmail("");
      setName("");
      setRole("USER");
      setInitialPassword("");
      await loadUsers();
      setMessage("新增使用者成功。請將重設連結提供給新使用者。");
    } catch (requestError: unknown) {
      setError(
        getApiErrorMessage(requestError, "新增失敗：可能是 Email 已存在或資料不完整", {
          messageMap: {
            "Email already exists": "新增失敗：此 Email 已存在。",
            "Invalid payload": "新增失敗：請確認必填欄位與密碼格式。",
          },
        })
      );
    }
  }

  const activeUsers = users.filter((user) => user.isActive);
  const inactiveUsers = users.filter((user) => !user.isActive);

  function updateWorkHoursDraft(userId: string, key: "workStart" | "workEnd", value: string) {
    setWorkHoursDrafts((prev) => ({
      ...prev,
      [userId]: {
        workStart: prev[userId]?.workStart ?? "09:00",
        workEnd: prev[userId]?.workEnd ?? "18:00",
        [key]: value,
      },
    }));
  }

  async function saveUserWorkHours(user: User) {
    const draft = workHoursDrafts[user.id];
    if (!draft?.workStart || !draft?.workEnd) {
      setError("請先填入完整上下班時間。");
      return;
    }

    setError("");
    setMessage("");
    try {
      await api.patch(`/api/admin/users/${user.id}`, {
        workStart: draft.workStart,
        workEnd: draft.workEnd,
      });
      await loadUsers();
      setMessage(`已更新 ${user.name} 的工時設定。`);
    } catch (requestError) {
      setError(getApiErrorMessage(requestError, "更新個人工時失敗，請稍後再試。"));
    }
  }

  async function clearUserWorkHours(user: User) {
    const ok = window.confirm(`要清除 ${user.name} 的個人工時並改回系統預設嗎？`);
    if (!ok) {
      return;
    }

    setError("");
    setMessage("");
    try {
      await api.patch(`/api/admin/users/${user.id}`, {
        workStart: null,
        workEnd: null,
      });
      await loadUsers();
      setMessage(`已清除 ${user.name} 的個人工時，改為預設班表。`);
    } catch (requestError) {
      setError(getApiErrorMessage(requestError, "清除個人工時失敗，請稍後再試。"));
    }
  }

  async function resetUserPassword(user: User) {
    const ok = window.confirm(`要為 ${user.name} 產生重設密碼連結嗎？`);
    if (!ok) {
      return;
    }

    setError("");
    setMessage("");
    try {
      const response = await api.post(`/api/admin/users/${user.id}/reset-password`);
      setResetToken(response.data.resetToken ?? "");
      setResetUrl(response.data.resetUrl ?? "");
      setMessage(`已為 ${user.name} 產生重設連結。`);
    } catch (requestError) {
      setError(getApiErrorMessage(requestError, "產生重設連結失敗。"));
    }
  }

  async function deleteUser(user: User) {
    const ok = window.confirm(`要永久刪除 ${user.name}（${user.email}）嗎？此動作無法復原。`);
    if (!ok) {
      return;
    }

    setError("");
    setMessage("");
    try {
      await api.delete(`/api/admin/users/${user.id}`);
      await loadUsers();
      setMessage(`已永久刪除 ${user.name}。`);
    } catch (requestError) {
      setError(
        getApiErrorMessage(requestError, "刪除使用者失敗。", {
          messageMap: {
            "Deactivate user before deleting": "請先停用帳號，再執行刪除。",
            "Cannot delete your own account": "不能刪除目前登入中的管理者帳號。",
            "At least one admin must remain": "系統至少需保留一位管理者，無法刪除。",
          },
        })
      );
    }
  }

  async function toggleUserStatus(userId: string, nextIsActive: boolean) {
    const actionLabel = nextIsActive ? "啟用" : "停用";
    const ok = window.confirm(`確定要${actionLabel}這位使用者嗎？`);
    if (!ok) {
      return;
    }
    setError("");
    setMessage("");
    try {
      await api.patch(`/api/admin/users/${userId}/status`, { isActive: nextIsActive });
      await loadUsers();
      setMessage(`使用者已${nextIsActive ? "啟用" : "停用"}。`);
    } catch (err) {
      setError(getApiErrorMessage(err, "更新使用者狀態失敗，請稍後再試。"));
    }
  }

  return (
    <div className="card">
      <h1>使用者管理</h1>
      <form onSubmit={onSubmit}>
        <label>Email</label>
        <input value={email} onChange={(event) => setEmail(event.target.value)} />
        <label>姓名</label>
        <input value={name} onChange={(event) => setName(event.target.value)} />
        <label>角色</label>
        <select value={role} onChange={(event) => setRole(event.target.value as "ADMIN" | "USER")}>
          <option value="USER">USER</option>
          <option value="ADMIN">ADMIN</option>
        </select>
        <label>初始密碼（選填，至少 8 碼）</label>
        <input
          type="password"
          value={initialPassword}
          onChange={(event) => setInitialPassword(event.target.value)}
          placeholder="不填則系統自動產生臨時密碼"
        />
        <button type="submit">新增使用者</button>
      </form>

      {message ? <p className="status-ok">{message}</p> : null}
      {error ? <p className="error">{error}</p> : null}

      {resetToken ? <p>重設密碼 Token：<strong>{resetToken}</strong></p> : null}
      {resetUrl ? <p>重設密碼連結：<a href={resetUrl}>{resetUrl}</a></p> : null}
      {temporaryPassword ? <p>系統產生臨時密碼：<strong>{temporaryPassword}</strong></p> : null}
      {onboardingToken ? <p>新使用者首登重設 Token：<strong>{onboardingToken}</strong></p> : null}
      {onboardingUrl ? <p>新使用者首登重設連結：<a href={onboardingUrl}>{onboardingUrl}</a></p> : null}

      <h2>啟用中的帳號</h2>
      <table>
        <thead>
          <tr>
            <th>Email</th>
            <th>姓名</th>
            <th>角色</th>
            <th>個人工時</th>
            <th>操作</th>
          </tr>
        </thead>
        <tbody>
          {activeUsers.map((user) => (
            <tr key={user.id}>
              <td>{user.email}</td>
              <td>{user.name}</td>
              <td>{user.role}</td>
              <td>
                <div className="row">
                  <input
                    type="time"
                    value={workHoursDrafts[user.id]?.workStart ?? user.workStart}
                    onChange={(event) => updateWorkHoursDraft(user.id, "workStart", event.target.value)}
                  />
                  <input
                    type="time"
                    value={workHoursDrafts[user.id]?.workEnd ?? user.workEnd}
                    onChange={(event) => updateWorkHoursDraft(user.id, "workEnd", event.target.value)}
                  />
                </div>
                <p className="form-hint">{user.hasCustomWorkHours ? "已套用個人工時" : "使用系統預設工時"}</p>
              </td>
              <td>
                <div className="row">
                  <button type="button" onClick={() => saveUserWorkHours(user)}>儲存工時</button>
                  <button type="button" onClick={() => clearUserWorkHours(user)}>改回預設</button>
                </div>
                <div className="row">
                  <button type="button" onClick={() => resetUserPassword(user)}>重設密碼</button>
                  <button type="button" onClick={() => toggleUserStatus(user.id, false)}>停用</button>
                </div>
              </td>
            </tr>
          ))}
        </tbody>
      </table>

      <h2>停用中的帳號</h2>
      <table>
        <thead>
          <tr>
            <th>Email</th>
            <th>姓名</th>
            <th>角色</th>
            <th>個人工時</th>
            <th>操作</th>
          </tr>
        </thead>
        <tbody>
          {inactiveUsers.map((user) => (
            <tr key={user.id}>
              <td>{user.email}</td>
              <td>{user.name}</td>
              <td>{user.role}</td>
              <td>{user.workStart} - {user.workEnd}</td>
              <td>
                <div className="row">
                  <button type="button" onClick={() => toggleUserStatus(user.id, true)}>啟用</button>
                  <button type="button" className="danger" onClick={() => deleteUser(user)}>永久刪除</button>
                </div>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
