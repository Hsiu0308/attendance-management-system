import { FormEvent, useEffect, useState } from "react";
import api from "../lib/api";
import { getApiErrorMessage } from "../lib/feedback";

type LeaveType = { id: string; name: string };
type LeaveRecord = {
  id: string;
  status: string;
  reason: string;
  leaveType: { name: string };
};

export default function LeavePage() {
  const [types, setTypes] = useState<LeaveType[]>([]);
  const [leaveTypeId, setLeaveTypeId] = useState("");
  const [startAt, setStartAt] = useState("");
  const [endAt, setEndAt] = useState("");
  const [reason, setReason] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [records, setRecords] = useState<LeaveRecord[]>([]);
  const [submitting, setSubmitting] = useState(false);

  async function loadRecords() {
    const response = await api.get("/api/leave/mine");
    setRecords(response.data);
  }

  useEffect(() => {
    Promise.all([api.get("/api/leave-types"), api.get("/api/leave/mine")])
      .then(([typesResponse, recordsResponse]) => {
        setTypes(typesResponse.data);
        if (typesResponse.data.length) {
          setLeaveTypeId(typesResponse.data[0].id);
        }
        setRecords(recordsResponse.data);
      })
      .catch(() => {
        setTypes([]);
      });
  }, []);

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    setError("");
    setMessage("");
    setSubmitting(true);
    try {
      await api.post("/api/leave", { leaveTypeId, startAt, endAt, reason });
      setMessage("請假申請已送出");
      await loadRecords();
    } catch (err) {
      setError(getApiErrorMessage(err, "請假申請送出失敗，請檢查欄位後重試。"));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="card">
      <h1>請假申請</h1>
      <form onSubmit={onSubmit}>
        <label>假別</label>
        <select value={leaveTypeId} onChange={(event) => setLeaveTypeId(event.target.value)}>
          {types.map((type) => (
            <option key={type.id} value={type.id}>
              {type.name}
            </option>
          ))}
        </select>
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
        <p className="form-hint">請填寫具體原因，方便簽核者快速判斷。</p>
        <textarea required value={reason} onChange={(event) => setReason(event.target.value)} />
        <button type="submit" disabled={submitting}>
          {submitting ? "送出中..." : "送出"}
        </button>
      </form>
      {message ? <p className="status-ok">{message}</p> : null}
      {error ? <p className="error">{error}</p> : null}

      <h2>我的請假紀錄</h2>
      <table>
        <thead>
          <tr>
            <th>假別</th>
            <th>狀態</th>
            <th>原因</th>
          </tr>
        </thead>
        <tbody>
          {records.map((record) => (
            <tr key={record.id}>
              <td>{record.leaveType?.name ?? "-"}</td>
              <td>{record.status}</td>
              <td>{record.reason}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
