import axios from "axios";

type MessageMap = Record<string, string>;

export const missedAttendanceMessageMap: MessageMap = {
  "Submission window expired": "已超過可補登期限，請聯絡管理員協助。",
  "Missing clock-out requires an existing clock-in record": "找不到可補登下班的上班打卡紀錄。",
  "Request is not pending approval": "此補登申請目前不是待簽核狀態。",
};

export function getApiErrorMessage(
  err: unknown,
  fallback: string,
  options?: {
    codeMap?: MessageMap;
    messageMap?: MessageMap;
  }
): string {
  if (!axios.isAxiosError(err)) {
    return fallback;
  }

  const code = err.response?.data?.code;
  if (typeof code === "string" && options?.codeMap?.[code]) {
    return options.codeMap[code];
  }

  const apiMessage = err.response?.data?.message;
  if (typeof apiMessage === "string") {
    if (options?.messageMap?.[apiMessage]) {
      return options.messageMap[apiMessage];
    }
    if (apiMessage.length > 0) {
      return apiMessage;
    }
  }

  return fallback;
}