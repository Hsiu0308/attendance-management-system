import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { attendanceApi } from "../lib/api";
import { getApiErrorMessage } from "../lib/feedback";

type AttendanceRecord = {
  id: string;
  dateKey: string;
  clockInAt: string;
  clockOutAt: string | null;
};

export default function AttendancePage() {
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [records, setRecords] = useState<AttendanceRecord[]>([]);

  function getErrorMessage(err: unknown): string {
    return getApiErrorMessage(err, "打卡失敗，請稍後再試。", {
      codeMap: {
        PASSWORD_CHANGE_REQUIRED: "請先到修改密碼頁完成首次改密碼，再使用打卡功能。",
      },
      messageMap: {
        "Current session already clocked in": "你目前還有未下班的打卡紀錄，請先下班打卡。",
        "Already clocked out": "今天已經下班打卡。",
        "Clock-in record not found": "尚未上班打卡，無法下班打卡。",
        "Clock-in record not found. Submit missed attendance adjustment.": "找不到上班打卡，請到補打卡頁送出補登申請。",
      },
    });
  }

  async function loadData() {
    const historyRes = await attendanceApi.history();
    setRecords(historyRes.data);
  }

  useEffect(() => {
    loadData();
  }, []);

  async function clockIn() {
    setError("");
    setMessage("");
    try {
      const response = await attendanceApi.clockIn();
      setMessage(
        response.data.isLate
          ? `上班打卡成功，${response.data.reminder}`
          : "上班打卡成功，今日準時"
      );
      await loadData();
    } catch (err) {
      setError(getErrorMessage(err));
    }
  }

  async function clockOut() {
    setError("");
    setMessage("");
    try {
      await attendanceApi.clockOut();
      setMessage("下班打卡成功");
      await loadData();
    } catch (err) {
      setError(getErrorMessage(err));
    }
  }

  return (
    <div className="card">
      <h1>打卡</h1>
      <p className="muted">
        補打卡已移到獨立頁面，請到
        <Link className="quick-link" to="/attendance/missed">補打卡</Link>
        申請。
      </p>
      <div className="row">
        <button onClick={clockIn}>上班打卡</button>
        <button onClick={clockOut}>下班打卡</button>
      </div>
      {message ? <p className="status-ok">{message}</p> : null}
      {error ? <p className="error">{error}</p> : null}

      <h2>我的打卡紀錄</h2>
      <table>
        <thead>
          <tr>
            <th>日期</th>
            <th>上班時間</th>
            <th>下班時間</th>
          </tr>
        </thead>
        <tbody>
          {records.map((record) => (
            <tr key={record.id}>
              <td>{record.dateKey}</td>
              <td>{new Date(record.clockInAt).toLocaleString()}</td>
              <td>{record.clockOutAt ? new Date(record.clockOutAt).toLocaleString() : "-"}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
