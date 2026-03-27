import { useEffect, useState } from "react";
import api, { attendanceApi } from "../lib/api";
import { getApiErrorMessage } from "../lib/feedback";
import { getStoredUser } from "../lib/auth";

type AttendanceRecord = {
  id: string;
  dateKey: string;
  clockInAt: string;
  clockOutAt: string | null;
  adjustmentEligible?: boolean;
  adjustmentStatus?: string | null;
  user?: { name: string; email: string };
};

type MissedAttendanceRecord = {
  id: string;
  dateKey: string;
  missingType: "CLOCK_IN" | "CLOCK_OUT";
  status: string;
  reason: string;
  createdAt: string;
  auditEvents?: Array<{
    id: string;
    action: string;
    createdAt: string;
  }>;
};

type LeaveRecord = {
  id: string;
  status: string;
  reason: string;
  leaveType?: { name: string };
  user?: { name: string; email: string };
};

type OvertimeRecord = {
  id: string;
  status: string;
  reason: string;
  user?: { name: string; email: string };
};

const PAGE_SIZE = 10;

function paginate<T>(items: T[], page: number): T[] {
  const start = (page - 1) * PAGE_SIZE;
  return items.slice(start, start + PAGE_SIZE);
}

type RecordsPageProps = {
  scope: "mine" | "admin";
};

export default function RecordsPage({ scope }: RecordsPageProps) {
  const user = getStoredUser();
  const canAdmin = user?.role === "ADMIN";
  const isAdminView = scope === "admin" && canAdmin;
  const [attendance, setAttendance] = useState<AttendanceRecord[]>([]);
  const [leaveRecords, setLeaveRecords] = useState<LeaveRecord[]>([]);
  const [overtimeRecords, setOvertimeRecords] = useState<OvertimeRecord[]>([]);
  const [missedAttendanceRecords, setMissedAttendanceRecords] = useState<MissedAttendanceRecord[]>([]);
  const [keyword, setKeyword] = useState("");
  const [leaveStatus, setLeaveStatus] = useState("ALL");
  const [overtimeStatus, setOvertimeStatus] = useState("ALL");
  const [attendancePage, setAttendancePage] = useState(1);
  const [leavePage, setLeavePage] = useState(1);
  const [overtimePage, setOvertimePage] = useState(1);
  const [error, setError] = useState("");

  useEffect(() => {
    const attendancePath = isAdminView ? "/api/attendance/all" : "/api/attendance/history";
    const leavePath = isAdminView ? "/api/leave/all" : "/api/leave/mine";
    const overtimePath = isAdminView ? "/api/overtime/all" : "/api/overtime/mine";

    Promise.all([
      api.get(attendancePath),
      api.get(leavePath),
      api.get(overtimePath),
      isAdminView ? Promise.resolve({ data: [] }) : attendanceApi.listMissedRequests(),
    ])
      .then(([attendanceRes, leaveRes, overtimeRes, missedRes]) => {
        setAttendance(attendanceRes.data);
        setLeaveRecords(leaveRes.data);
        setOvertimeRecords(overtimeRes.data);
        setMissedAttendanceRecords(missedRes.data);
        setAttendancePage(1);
        setLeavePage(1);
        setOvertimePage(1);
      })
      .catch((err) => {
        setError(getApiErrorMessage(err, "載入紀錄失敗，請稍後再試。"));
      });
  }, [isAdminView]);

  useEffect(() => {
    setAttendancePage(1);
    setLeavePage(1);
    setOvertimePage(1);
  }, [keyword, leaveStatus, overtimeStatus]);

  const keywordNormalized = keyword.trim().toLowerCase();

  const filteredAttendance = attendance.filter((record) => {
    if (!keywordNormalized || !isAdminView) {
      return true;
    }
    const owner = `${record.user?.name ?? ""} ${record.user?.email ?? ""}`.toLowerCase();
    return owner.includes(keywordNormalized) || record.dateKey.includes(keywordNormalized);
  });

  const filteredLeave = leaveRecords.filter((record) => {
    const statusMatch = leaveStatus === "ALL" || record.status === leaveStatus;
    if (!statusMatch) {
      return false;
    }
    if (!keywordNormalized || !isAdminView) {
      return true;
    }
    const owner = `${record.user?.name ?? ""} ${record.user?.email ?? ""}`.toLowerCase();
    return owner.includes(keywordNormalized) || record.reason.toLowerCase().includes(keywordNormalized);
  });

  const filteredOvertime = overtimeRecords.filter((record) => {
    const statusMatch = overtimeStatus === "ALL" || record.status === overtimeStatus;
    if (!statusMatch) {
      return false;
    }
    if (!keywordNormalized || !isAdminView) {
      return true;
    }
    const owner = `${record.user?.name ?? ""} ${record.user?.email ?? ""}`.toLowerCase();
    return owner.includes(keywordNormalized) || record.reason.toLowerCase().includes(keywordNormalized);
  });

  const pagedAttendance = paginate(filteredAttendance, attendancePage);
  const pagedLeave = paginate(filteredLeave, leavePage);
  const pagedOvertime = paginate(filteredOvertime, overtimePage);

  const attendanceTotalPages = Math.max(1, Math.ceil(filteredAttendance.length / PAGE_SIZE));
  const leaveTotalPages = Math.max(1, Math.ceil(filteredLeave.length / PAGE_SIZE));
  const overtimeTotalPages = Math.max(1, Math.ceil(filteredOvertime.length / PAGE_SIZE));

  function renderPager(page: number, totalPages: number, onPrev: () => void, onNext: () => void) {
    return (
      <div className="records-pagination">
        <button type="button" onClick={onPrev} disabled={page <= 1}>
          上一頁
        </button>
        <span>
          第 {page} / {totalPages} 頁
        </span>
        <button type="button" onClick={onNext} disabled={page >= totalPages}>
          下一頁
        </button>
      </div>
    );
  }

  return (
    <div className="card">
      <h1>{isAdminView ? "紀錄中心（管理檢視）" : "紀錄中心（個人檢視）"}</h1>
      <p className="muted">{isAdminView ? "可用關鍵字、狀態與分頁快速查詢團隊紀錄。" : "查看你的個人打卡、請假與加班紀錄。"}</p>

      <div className="records-filters">
        {isAdminView ? (
          <>
            <label>
              人員關鍵字
              <input
                value={keyword}
                placeholder="姓名或 email"
                onChange={(event) => setKeyword(event.target.value)}
              />
            </label>
          </>
        ) : null}
        <label>
          請假狀態
          <select value={leaveStatus} onChange={(event) => setLeaveStatus(event.target.value)}>
            <option value="ALL">全部</option>
            <option value="PENDING">PENDING</option>
            <option value="APPROVED">APPROVED</option>
            <option value="REJECTED">REJECTED</option>
          </select>
        </label>
        <label>
          加班狀態
          <select value={overtimeStatus} onChange={(event) => setOvertimeStatus(event.target.value)}>
            <option value="ALL">全部</option>
            <option value="PENDING">PENDING</option>
            <option value="APPROVED">APPROVED</option>
            <option value="REJECTED">REJECTED</option>
          </select>
        </label>
      </div>

      {error ? <p className="error">{error}</p> : null}

      <h2>上班打卡紀錄</h2>
      <table>
        <thead>
          <tr>
            <th>日期</th>
            <th>上班</th>
            <th>下班</th>
            <th>補登</th>
            {isAdminView ? <th>人員</th> : null}
          </tr>
        </thead>
        <tbody>
          {pagedAttendance.map((record) => (
            <tr key={record.id}>
              <td>{record.dateKey}</td>
              <td>{new Date(record.clockInAt).toLocaleString()}</td>
              <td>{record.clockOutAt ? new Date(record.clockOutAt).toLocaleString() : "-"}</td>
              <td>{record.adjustmentStatus ?? (record.adjustmentEligible ? "可補登" : "-")}</td>
              {isAdminView ? <td>{record.user?.name ?? record.user?.email ?? "-"}</td> : null}
            </tr>
          ))}
        </tbody>
      </table>
      {renderPager(
        attendancePage,
        attendanceTotalPages,
        () => setAttendancePage((page) => Math.max(1, page - 1)),
        () => setAttendancePage((page) => Math.min(attendanceTotalPages, page + 1))
      )}

      <h2>請假紀錄</h2>
      <table>
        <thead>
          <tr>
            <th>假別</th>
            <th>狀態</th>
            <th>原因</th>
            {isAdminView ? <th>人員</th> : null}
          </tr>
        </thead>
        <tbody>
          {pagedLeave.map((record) => (
            <tr key={record.id}>
              <td>{record.leaveType?.name ?? "-"}</td>
              <td>{record.status}</td>
              <td>{record.reason}</td>
              {isAdminView ? <td>{record.user?.name ?? record.user?.email ?? "-"}</td> : null}
            </tr>
          ))}
        </tbody>
      </table>
      {renderPager(
        leavePage,
        leaveTotalPages,
        () => setLeavePage((page) => Math.max(1, page - 1)),
        () => setLeavePage((page) => Math.min(leaveTotalPages, page + 1))
      )}

      <h2>加班紀錄</h2>
      <table>
        <thead>
          <tr>
            <th>狀態</th>
            <th>原因</th>
            {isAdminView ? <th>人員</th> : null}
          </tr>
        </thead>
        <tbody>
          {pagedOvertime.map((record) => (
            <tr key={record.id}>
              <td>{record.status}</td>
              <td>{record.reason}</td>
              {isAdminView ? <td>{record.user?.name ?? record.user?.email ?? "-"}</td> : null}
            </tr>
          ))}
        </tbody>
      </table>
      {renderPager(
        overtimePage,
        overtimeTotalPages,
        () => setOvertimePage((page) => Math.max(1, page - 1)),
        () => setOvertimePage((page) => Math.min(overtimeTotalPages, page + 1))
      )}

      {!isAdminView ? (
        <>
          <h2>忘記打卡補登紀錄</h2>
          <table>
            <thead>
              <tr>
                <th>日期</th>
                <th>類型</th>
                <th>狀態</th>
                <th>原因</th>
                <th>時間軸</th>
              </tr>
            </thead>
            <tbody>
              {missedAttendanceRecords.map((record) => (
                <tr key={record.id}>
                  <td>{record.dateKey}</td>
                  <td>{record.missingType === "CLOCK_IN" ? "缺上班卡" : "缺下班卡"}</td>
                  <td>{record.status}</td>
                  <td>{record.reason}</td>
                  <td>
                    {(record.auditEvents ?? []).map((event) => `${event.action}(${new Date(event.createdAt).toLocaleString()})`).join(" -> ") || "-"}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </>
      ) : null}
    </div>
  );
}
