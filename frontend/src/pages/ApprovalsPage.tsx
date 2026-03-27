import { useEffect, useState } from "react";
import api, { attendanceApi } from "../lib/api";
import { getApiErrorMessage, missedAttendanceMessageMap } from "../lib/feedback";

type LeavePending = {
  id: string;
  level: number;
  reason: string;
  user?: { name: string; email: string };
  leaveType?: { name: string };
};

type OvertimePending = {
  id: string;
  level: number;
  reason: string;
  user?: { name: string; email: string };
};

type MissedAttendancePending = {
  id: string;
  dateKey: string;
  missingType: "CLOCK_IN" | "CLOCK_OUT";
  reason: string;
  status: string;
  user?: { name: string; email: string };
};

function levelText(level: number): string {
  if (level === 1) {
    return "第一層";
  }
  if (level === 2) {
    return "第二層";
  }
  return `第 ${level} 層`;
}

function shortCode(id: string, prefix: string): string {
  return `${prefix}-${id.slice(0, 8).toUpperCase()}`;
}

export default function ApprovalsPage() {
  const [leavePending, setLeavePending] = useState<LeavePending[]>([]);
  const [overtimePending, setOvertimePending] = useState<OvertimePending[]>([]);
  const [missedPending, setMissedPending] = useState<MissedAttendancePending[]>([]);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  function getErrorMessage(err: unknown): string {
    return getApiErrorMessage(err, "簽核失敗，請稍後再試。", {
      codeMap: {
        PASSWORD_CHANGE_REQUIRED: "請先到儀表板完成密碼修改，再進行簽核。",
      },
      messageMap: {
        "Level 2 must be approved by another admin": "第二層簽核需要由另一位管理員處理。",
        ...missedAttendanceMessageMap,
      },
    });
  }

  async function loadPending() {
    const [leaveRes, overtimeRes, missedRes] = await Promise.all([
      api.get("/api/leave/pending"),
      api.get("/api/overtime/pending"),
      attendanceApi.listPendingMissedRequests(),
    ]);
    setLeavePending(leaveRes.data);
    setOvertimePending(overtimeRes.data);
    setMissedPending(missedRes.data);
  }

  useEffect(() => {
    void loadPending();
  }, []);

  async function approveLeave(leaveId: string) {
    setError("");
    setMessage("");
    try {
      await api.post(`/api/leave/${leaveId}/approve`);
      setMessage("請假簽核完成");
      await loadPending();
    } catch (err) {
      setError(getErrorMessage(err));
    }
  }

  async function rejectLeave(leaveId: string) {
    setError("");
    setMessage("");
    try {
      await api.post(`/api/leave/${leaveId}/reject`);
      setMessage("請假已駁回");
      await loadPending();
    } catch (err) {
      setError(getErrorMessage(err));
    }
  }

  async function approveOvertime(overtimeId: string) {
    setError("");
    setMessage("");
    try {
      await api.post(`/api/overtime/${overtimeId}/approve`);
      setMessage("加班簽核完成");
      await loadPending();
    } catch (err) {
      setError(getErrorMessage(err));
    }
  }

  async function rejectOvertime(overtimeId: string) {
    setError("");
    setMessage("");
    try {
      await api.post(`/api/overtime/${overtimeId}/reject`);
      setMessage("加班已駁回");
      await loadPending();
    } catch (err) {
      setError(getErrorMessage(err));
    }
  }

  async function decideMissed(requestId: string, approve: boolean) {
    const note = window.prompt(approve ? "請輸入核准備註" : "請輸入駁回原因");
    if (!note || !note.trim()) {
      return;
    }

    setError("");
    setMessage("");
    try {
      await attendanceApi.decideMissedRequest(requestId, {
        approve,
        decisionNote: note.trim(),
      });
      setMessage(approve ? "忘記打卡補登已核准" : "忘記打卡補登已駁回");
      await loadPending();
    } catch (err) {
      setError(getErrorMessage(err));
    }
  }

  return (
    <div className="approvals-layout">
      <section className="card approvals-hero">
        <p className="eyebrow">Admin Inbox</p>
        <h1>簽核待辦</h1>
        <p className="muted">集中處理請假與加班申請，快速完成核准與駁回決策。</p>
        <div className="stats-grid">
          <div className="stat-card">
            <p className="label">待簽核總數</p>
            <p className="value">{leavePending.length + overtimePending.length + missedPending.length}</p>
          </div>
          <div className="stat-card">
            <p className="label">請假單</p>
            <p className="value">{leavePending.length}</p>
          </div>
          <div className="stat-card">
            <p className="label">加班單</p>
            <p className="value">{overtimePending.length}</p>
          </div>
          <div className="stat-card">
            <p className="label">補登單</p>
            <p className="value">{missedPending.length}</p>
          </div>
        </div>
      </section>

      <section className="card">
        <h2>待簽核請假單</h2>
        {leavePending.length === 0 ? <p className="muted">目前沒有待簽核的請假單。</p> : null}
        {leavePending.map((item) => (
          <div key={item.id} className="pending-item">
            <div className="pending-title-row">
              <p className="pending-title">請假單 {shortCode(item.id, "LEAVE")}</p>
              <span className="pending-badge">{levelText(item.level)}</span>
            </div>
            <p className="pending-meta">申請人：{item.user?.name ?? item.user?.email ?? "-"}</p>
            <p className="pending-meta">假別：{item.leaveType?.name ?? "-"}</p>
            <p className="pending-reason">原因：{item.reason}</p>
            <div className="row">
              <button onClick={() => approveLeave(item.id)}>核准</button>
              <button className="danger" onClick={() => rejectLeave(item.id)}>
                駁回
              </button>
            </div>
          </div>
        ))}
      </section>

      <section className="card">
        <h2>待簽核加班單</h2>
        {overtimePending.length === 0 ? <p className="muted">目前沒有待簽核的加班單。</p> : null}
        {overtimePending.map((item) => (
          <div key={item.id} className="pending-item">
            <div className="pending-title-row">
              <p className="pending-title">加班單 {shortCode(item.id, "OT")}</p>
              <span className="pending-badge">{levelText(item.level)}</span>
            </div>
            <p className="pending-meta">申請人：{item.user?.name ?? item.user?.email ?? "-"}</p>
            <p className="pending-reason">原因：{item.reason}</p>
            <div className="row">
              <button onClick={() => approveOvertime(item.id)}>核准</button>
              <button className="danger" onClick={() => rejectOvertime(item.id)}>
                駁回
              </button>
            </div>
          </div>
        ))}
      </section>

      <section className="card">
        <h2>待簽核忘記打卡補登</h2>
        {missedPending.length === 0 ? <p className="muted">目前沒有待簽核的補登申請。</p> : null}
        {missedPending.map((item) => (
          <div key={item.id} className="pending-item">
            <div className="pending-title-row">
              <p className="pending-title">補登單 {shortCode(item.id, "ATTN")}</p>
              <span className="pending-badge">{item.missingType === "CLOCK_IN" ? "缺上班卡" : "缺下班卡"}</span>
            </div>
            <p className="pending-meta">申請人：{item.user?.name ?? item.user?.email ?? "-"}</p>
            <p className="pending-meta">日期：{item.dateKey}</p>
            <p className="pending-reason">原因：{item.reason}</p>
            <div className="row">
              <button onClick={() => decideMissed(item.id, true)}>核准</button>
              <button className="danger" onClick={() => decideMissed(item.id, false)}>
                駁回
              </button>
            </div>
          </div>
        ))}
      </section>

      {message ? <p className="status-ok">{message}</p> : null}
      {error ? <p className="error">{error}</p> : null}
    </div>
  );
}
