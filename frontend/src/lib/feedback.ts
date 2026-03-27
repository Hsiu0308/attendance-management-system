import axios from "axios";

type MessageMap = Record<string, string>;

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