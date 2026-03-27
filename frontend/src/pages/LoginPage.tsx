import { FormEvent, useState } from "react";
import { useNavigate } from "react-router-dom";
import api from "../lib/api";
import { setAuthSession } from "../lib/auth";
import { getApiErrorMessage } from "../lib/feedback";

export default function LoginPage() {
  const navigate = useNavigate();
  const [email, setEmail] = useState("admin@company.local");
  const [password, setPassword] = useState("ChangeMe123!");
  const [error, setError] = useState("");

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    setError("");
    try {
      const response = await api.post("/api/auth/login", { email, password });
      setAuthSession(response.data.token, response.data.user);
      if (response.data.user?.mustChangePassword) {
        navigate("/change-password");
        return;
      }
      navigate("/");
    } catch (err) {
      setError(
        getApiErrorMessage(err, "登入失敗，請檢查帳號密碼。", {
          messageMap: {
            "Invalid credentials": "登入失敗，請檢查帳號密碼。",
          },
        })
      );
    }
  }

  return (
    <div className="card narrow">
      <h1>登入系統</h1>
      <form onSubmit={onSubmit}>
        <label>Email</label>
        <input value={email} onChange={(event) => setEmail(event.target.value)} />

        <label>Password</label>
        <input type="password" value={password} onChange={(event) => setPassword(event.target.value)} />
        {error ? <p className="error">{error}</p> : null}

        <button type="submit">登入</button>
      </form>
      <p>忘記密碼請聯絡管理者，由管理者在使用者管理頁產生重設連結。</p>
    </div>
  );
}

