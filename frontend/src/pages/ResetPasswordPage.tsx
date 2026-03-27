import { FormEvent, useEffect, useState } from "react";
import api from "../lib/api";
import { getApiErrorMessage } from "../lib/feedback";

export default function ResetPasswordPage() {
  const [email, setEmail] = useState("");
  const [token, setToken] = useState("");
  const [password, setPassword] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const urlToken = params.get("token");
    const urlEmail = params.get("email");

    if (urlToken) {
      setToken(urlToken);
    }
    if (urlEmail) {
      setEmail(urlEmail);
    }
  }, []);

  async function requestReset(event: FormEvent) {
    event.preventDefault();
    setError("");
    setMessage("");
    try {
      await api.post("/api/auth/request-password-reset", { email });
      setMessage("已送出重設連結（開發環境請查看後端 log）。");
    } catch (err) {
      setError(getApiErrorMessage(err, "寄送重設連結失敗，請稍後再試。"));
    }
  }

  async function submitReset(event: FormEvent) {
    event.preventDefault();
    setError("");
    setMessage("");
    try {
      await api.post("/api/auth/reset-password", { token, password });
      setMessage("密碼重設成功，請回登入頁。");
    } catch (err) {
      setError(
        getApiErrorMessage(err, "重設密碼失敗，請確認連結與密碼格式。", {
          messageMap: {
            "Invalid token": "重設連結已失效或不正確，請重新申請。",
          },
        })
      );
    }
  }

  return (
    <div className="card narrow">
      <h1>重設密碼</h1>
      <p>若你收到 admin 提供的連結，直接打開連結後在下方輸入新密碼即可。</p>

      <form onSubmit={requestReset}>
        <label>Email</label>
        <input value={email} onChange={(event) => setEmail(event.target.value)} />
        <button type="submit">寄送重設連結</button>
      </form>

      <form onSubmit={submitReset}>
        <label>Token</label>
        <input value={token} onChange={(event) => setToken(event.target.value)} />
        <label>新密碼</label>
        <input type="password" value={password} onChange={(event) => setPassword(event.target.value)} />
        <button type="submit">送出重設</button>
      </form>

      {message ? <p className="status-ok">{message}</p> : null}
      {error ? <p className="error">{error}</p> : null}
    </div>
  );
}
