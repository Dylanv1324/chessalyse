import { notFound } from "next/navigation";
import type { AnalysisReport } from "@wintrbetter/shared";
import { getReport } from "../../../lib/api";
import ReportCard from "../../../components/report-card";

interface ReportPageProps {
  params: { slug: string };
}

export default async function ReportPage({ params }: ReportPageProps) {
  const report = await getReport(params.slug);

  if (!report) {
    notFound();
  }

  return (
    <div className="space-y-6">
      <h2 className="text-2xl font-semibold text-white">
        Game report{report.opening ? ` - ${report.opening}` : ""}
      </h2>
      <ReportCard report={report as AnalysisReport} />
    </div>
  );
}
