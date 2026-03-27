import { FormEvent, useState } from "react";
import api from "../lib/api";
import { getApiErrorMessage } from "../lib/feedback";

export default function ChangePasswordPage() {
  const [oldPassword, setOldPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    setError("");
    setMessage("");
    try {
      await api.post("/api/account/change-password", { oldPassword, newPassword });
      const userRaw = localStorage.getItem("user");
      if (userRaw) {
        const user = JSON.parse(userRaw);
        user.mustChangePassword = false;
        localStorage.setItem("user", JSON.stringify(user));
      }
      setMessage("密碼修改成功");
      setOldPassword("");
      setNewPassword("");
    } catch (err) {
      setError(
        getApiErrorMessage(err, "修改失敗，請確認舊密碼與新密碼格式。", {
          messageMap: {
            "Old password is incorrect": "舊密碼不正確，請重新輸入。",
          },
        })
      );
    }
  }

  return (
    <div className="card">
      <h1>修改密碼</h1>
      <form onSubmit={onSubmit}>
        <label>舊密碼</label>
        <input type="password" value={oldPassword} onChange={(event) => setOldPassword(event.target.value)} />
        <label>新密碼</label>
        <input type="password" value={newPassword} onChange={(event) => setNewPassword(event.target.value)} />
        <button type="submit">更新密碼</button>
      </form>
      {message ? <p className="status-ok">{message}</p> : null}
      {error ? <p className="error">{error}</p> : null}
    </div>
  );
}
