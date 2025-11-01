import type {
  AnalyzeRequest,
  AnalysisProgressPayload,
  AnalysisReport
} from "@wintrbetter/shared";
import { getApiBaseUrl, getReportPublicUrl } from "./config";

const apiBase = getApiBaseUrl();

export async function submitAnalysis(payload: AnalyzeRequest) {
  const res = await fetch(`${apiBase}/api/analyze`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload)
  });

  if (!res.ok) {
    const detail = await res.json().catch(() => ({}));
    throw new Error(detail?.message ?? "Unable to create job.");
  }

  return (await res.json()) as { jobId: string };
}

export async function fetchJobStatus(jobId: string) {
  const res = await fetch(`${apiBase}/api/jobs/${jobId}`, { cache: "no-store" });
  if (!res.ok) {
    throw new Error("Unable to fetch job status");
  }

  return (await res.json()) as AnalysisProgressPayload;
}

export async function getReport(slug: string) {
  const res = await fetch(`${apiBase}/api/reports/share/${slug}`, {
    cache: "no-store"
  });

  if (!res.ok) {
    if (res.status === 404) {
      return null;
    }
    throw new Error("Failed to load report");
  }

  const report = (await res.json()) as AnalysisReport;

  if (report.artifacts?.pdfUrl && !report.artifacts.pdfUrl.startsWith("http")) {
    report.artifacts.pdfUrl = `${getReportPublicUrl()}/${report.artifacts.pdfUrl}`;
  }

  if (report.artifacts?.pngUrl && !report.artifacts.pngUrl.startsWith("http")) {
    report.artifacts.pngUrl = `${getReportPublicUrl()}/${report.artifacts.pngUrl}`;
  }

  return report;
}
