export function getApiBaseUrl() {
  return process.env.NEXT_PUBLIC_API_BASE_URL?.replace(/\/$/, "") ?? "";
}

export function getWsBaseUrl() {
  return process.env.NEXT_PUBLIC_WS_URL?.replace(/\/$/, "") ?? "ws://localhost:4000/ws";
}

export function getReportPublicUrl() {
  return process.env.NEXT_PUBLIC_REPORT_PUBLIC_URL?.replace(/\/$/, "") ?? "";
}
