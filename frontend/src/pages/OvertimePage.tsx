import { FormEvent, useEffect, useState } from "react";
import api from "../lib/api";
import { getApiErrorMessage } from "../lib/feedback";

type OvertimeRecord = {
  id: string;
  status: string;
  reason: string;
};

export default function OvertimePage() {
  const [startAt, setStartAt] = useState("");
  const [endAt, setEndAt] = useState("");
  const [reason, setReason] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [records, setRecords] = useState<OvertimeRecord[]>([]);
  const [submitting, setSubmitting] = useState(false);

  async function loadRecords() {
    const response = await api.get("/api/overtime/mine");
    setRecords(response.data);
  }

  useEffect(() => {
    void loadRecords();
  }, []);

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    setError("");
    setMessage("");
    setSubmitting(true);
    try {
      await api.post("/api/overtime", { startAt, endAt, reason });
      setMessage("加班申請已送出");
      await loadRecords();
    } catch (err) {
      setError(getApiErrorMessage(err, "加班申請送出失敗，請檢查欄位後重試。"));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="card">
      <h1>加班申請</h1>
      <form onSubmit={onSubmit}>
        <label>開始時間</label>
        <input
          type="datetime-local"
          required
          onChange={(event) => setStartAt(new Date(event.target.value).toISOString())}
        />
        <label>結束時間</label>
        <input
          type="datetime-local"
          required
          onChange={(event) => setEndAt(new Date(event.target.value).toISOString())}
        />
        <label>原因</label>
        <p className="form-hint">請填寫加班內容與必要性，提升簽核效率。</p>
        <textarea required value={reason} onChange={(event) => setReason(event.target.value)} />
        <button type="submit" disabled={submitting}>
          {submitting ? "送出中..." : "送出"}
        </button>
      </form>
      {message ? <p className="status-ok">{message}</p> : null}
      {error ? <p className="error">{error}</p> : null}

      <h2>我的加班紀錄</h2>
      <table>
        <thead>
          <tr>
            <th>狀態</th>
            <th>原因</th>
          </tr>
        </thead>
        <tbody>
          {records.map((record) => (
            <tr key={record.id}>
              <td>{record.status}</td>
              <td>{record.reason}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
