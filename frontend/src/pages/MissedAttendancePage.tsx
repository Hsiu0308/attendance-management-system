import { useEffect, useMemo, useState } from "react";
import { attendanceApi, MissingAttendanceType } from "../lib/api";
import { getApiErrorMessage, missedAttendanceMessageMap } from "../lib/feedback";

type AttendanceRecord = {
  id: string;
  dateKey: string;
  clockInAt: string;
  clockOutAt: string | null;
  adjustmentEligible?: boolean;
  adjustmentStatus?: string | null;
};

type MissedAttendanceRequest = {
  id: string;
  dateKey: string;
  missingType: MissingAttendanceType;
  status: string;
  reason: string;
  createdAt: string;
};

function statusText(status: string): string {
  switch (status) {
    case "PENDING_APPROVAL":
      return "待簽核";
    case "APPROVED":
      return "已核准";
    case "REJECTED":
      return "已駁回";
    default:
      return status;
  }
}

function statusClass(status: string): string {
  if (status === "APPROVED") {
    return "chip chip--ok";
  }
  if (status === "REJECTED") {
    return "chip chip--danger";
  }
  return "chip chip--pending";
}

export default function MissedAttendancePage() {
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [records, setRecords] = useState<AttendanceRecord[]>([]);
  const [missedRequests, setMissedRequests] = useState<MissedAttendanceRequest[]>([]);
  const [formDateKey, setFormDateKey] = useState("");
  const [formMissingType, setFormMissingType] = useState<MissingAttendanceType>("CLOCK_OUT");
  const [formReason, setFormReason] = useState("");
  const [formEvidence, setFormEvidence] = useState("");
  const [formClockInAt, setFormClockInAt] = useState("");
  const [formClockOutAt, setFormClockOutAt] = useState("");

  async function loadData() {
    const [historyRes, missedRes] = await Promise.all([
      attendanceApi.history(),
      attendanceApi.listMissedRequests(),
    ]);
    setRecords(historyRes.data);
    setMissedRequests(missedRes.data);
  }

  useEffect(() => {
    void loadData();
  }, []);

  const eligibleRecords = useMemo(
    () => records.filter((record) => record.adjustmentEligible || record.clockOutAt === null),
    [records]
  );

  const pendingCount = useMemo(
    () => missedRequests.filter((item) => item.status === "PENDING_APPROVAL").length,
    [missedRequests]
  );

  const approvedCount = useMemo(
    () => missedRequests.filter((item) => item.status === "APPROVED").length,
    [missedRequests]
  );

  const rejectedCount = useMemo(
    () => missedRequests.filter((item) => item.status === "REJECTED").length,
    [missedRequests]
  );

  function useRecord(record: AttendanceRecord) {
    setFormDateKey(record.dateKey);
    setFormMissingType(record.clockOutAt ? "CLOCK_IN" : "CLOCK_OUT");
  }

  async function submitMissedRequest() {
    setError("");
    setMessage("");

    try {
      await attendanceApi.createMissedRequest({
        dateKey: formDateKey,
        missingType: formMissingType,
        reason: formReason,
        evidenceNote: formEvidence || undefined,
        requestedClockInAt: formClockInAt ? new Date(formClockInAt).toISOString() : undefined,
        requestedClockOutAt: formClockOutAt ? new Date(formClockOutAt).toISOString() : undefined,
      });
      setMessage("補登申請已送出。若符合規則會自動核准，否則進入待簽核。");
      setFormReason("");
      setFormEvidence("");
      setFormClockInAt("");
      setFormClockOutAt("");
      await loadData();
    } catch (err) {
      setError(
        getApiErrorMessage(err, "補登申請失敗，請稍後再試。", {
          messageMap: missedAttendanceMessageMap,
        })
      );
    }
  }

  return (
    <div className="missed-layout">
      <section className="card missed-hero">
        <p className="eyebrow">Attendance Recovery</p>
        <h1>補打卡</h1>
        <p className="muted">集中處理缺卡補登：先確認可補登紀錄，再送出申請並追蹤簽核狀態。</p>

        <div className="missed-summary">
          <div className="summary-card">
            <p className="label">可補登紀錄</p>
            <p className="value">{eligibleRecords.length}</p>
          </div>
          <div className="summary-card">
            <p className="label">待簽核</p>
            <p className="value">{pendingCount}</p>
          </div>
          <div className="summary-card">
            <p className="label">已核准 / 駁回</p>
            <p className="value">{approvedCount} / {rejectedCount}</p>
          </div>
        </div>
      </section>

      {message ? <p className="status-ok">{message}</p> : null}
      {error ? <p className="error">{error}</p> : null}

      <div className="split-grid">
        <section className="card surface-card">
          <h2>可補登的缺卡紀錄</h2>
          <p className="inline-note">點「套用」可帶入日期與缺卡類型，減少手動輸入。</p>
          <table className="compact-table">
            <thead>
              <tr>
                <th>日期</th>
                <th>上班時間</th>
                <th>下班時間</th>
                <th>目前狀態</th>
                <th>操作</th>
              </tr>
            </thead>
            <tbody>
              {eligibleRecords.length === 0 ? (
                <tr>
                  <td className="table-empty" colSpan={5}>目前沒有可補登紀錄</td>
                </tr>
              ) : (
                eligibleRecords.map((record) => (
                  <tr key={record.id}>
                    <td>{record.dateKey}</td>
                    <td>{new Date(record.clockInAt).toLocaleString()}</td>
                    <td>{record.clockOutAt ? new Date(record.clockOutAt).toLocaleString() : "-"}</td>
                    <td>{record.adjustmentStatus ?? "可補登"}</td>
                    <td className="record-pick">
                      <button type="button" onClick={() => useRecord(record)}>套用</button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </section>

        <section className="card surface-card">
          <h2>補登申請</h2>
          <form className="missed-form" onSubmit={(event) => event.preventDefault()}>
            <div className="form-grid">
              <label className="field">
                日期
                <input type="date" value={formDateKey} onChange={(event) => setFormDateKey(event.target.value)} />
              </label>
              <label className="field">
                缺卡類型
                <select
                  value={formMissingType}
                  onChange={(event) => setFormMissingType(event.target.value as MissingAttendanceType)}
                >
                  <option value="CLOCK_IN">缺上班卡</option>
                  <option value="CLOCK_OUT">缺下班卡</option>
                </select>
              </label>
            </div>
            <label className="field">
              原因
              <textarea value={formReason} onChange={(event) => setFormReason(event.target.value)} rows={3} />
            </label>
            <label className="field">
              佐證（選填）
              <input value={formEvidence} onChange={(event) => setFormEvidence(event.target.value)} placeholder="可填文字或連結" />
            </label>
            <div className="form-grid">
              <label className="field">
                補登上班時間（選填）
                <input
                  type="datetime-local"
                  value={formClockInAt}
                  onChange={(event) => setFormClockInAt(event.target.value)}
                />
              </label>
              <label className="field">
                補登下班時間（選填）
                <input
                  type="datetime-local"
                  value={formClockOutAt}
                  onChange={(event) => setFormClockOutAt(event.target.value)}
                />
              </label>
            </div>
            <div className="form-actions">
              <button type="button" onClick={submitMissedRequest}>送出補登申請</button>
            </div>
          </form>
        </section>
      </div>

      <section className="card surface-card">
        <h2>補登申請歷程</h2>
        <table>
          <thead>
            <tr>
              <th>日期</th>
              <th>類型</th>
              <th>狀態</th>
              <th>原因</th>
              <th>提交時間</th>
            </tr>
          </thead>
          <tbody>
            {missedRequests.length === 0 ? (
              <tr>
                <td className="table-empty" colSpan={5}>目前沒有補登申請紀錄</td>
              </tr>
            ) : (
              missedRequests.map((item) => (
                <tr key={item.id}>
                  <td>{item.dateKey}</td>
                  <td>{item.missingType === "CLOCK_IN" ? "缺上班卡" : "缺下班卡"}</td>
                  <td>
                    <span className={statusClass(item.status)}>{statusText(item.status)}</span>
                  </td>
                  <td>{item.reason}</td>
                  <td>{new Date(item.createdAt).toLocaleString()}</td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </section>
    </div>
  );
}
