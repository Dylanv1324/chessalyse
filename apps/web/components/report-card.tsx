"use client";

import {
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
  ReferenceLine
} from "recharts";
import type {
  AnalysisReport,
  AnalyzedMove,
  ReportSummary
} from "@wintrbetter/shared";
import { Button } from "./ui/button";

interface ReportCardProps {
  report: AnalysisReport;
}

export default function ReportCard({ report }: ReportCardProps) {
  return (
    <div className="space-y-6 rounded-xl border border-slate-800 bg-slate-900/60 p-6">
      <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
        <div>
          <h3 className="text-xl font-semibold text-white">Summary</h3>
          <p className="text-sm text-slate-300">
            {report.summary.totalMoves} moves analysed - {report.summary.totalBlunders} blunders - {" "}
            {report.summary.totalMistakes} mistakes - {report.summary.totalInaccuracies} inaccuracies
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {report.artifacts?.pdfUrl && (
            <Button variant="ghost" asChild>
              <a href={report.artifacts.pdfUrl} target="_blank" rel="noopener noreferrer">
                Download PDF
              </a>
            </Button>
          )}
          {report.artifacts?.pngUrl && (
            <Button variant="ghost" asChild>
              <a href={report.artifacts.pngUrl} target="_blank" rel="noopener noreferrer">
                Download PNG
              </a>
            </Button>
          )}
          <Button variant="ghost" asChild>
            <a href={`/report/${report.shareSlug}`} target="_blank" rel="noopener noreferrer">
              Share Link
            </a>
          </Button>
        </div>
      </div>

      <section className="grid gap-6 md:grid-cols-2">
        <StatsGrid summary={report.summary} />
        <div className="rounded-lg border border-slate-800 bg-slate-950/40 p-4">
          <h4 className="pb-2 text-sm font-semibold text-slate-200">Evaluation graph (centipawns)</h4>
          <div className="h-60">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={report.evalSeries}>
                <XAxis
                  dataKey="ply"
                  stroke="#94a3b8"
                  tick={{ fontSize: 11 }}
                />
                <YAxis
                  domain={["auto", "auto"]}
                  stroke="#94a3b8"
                  tick={{ fontSize: 11 }}
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: "#020617",
                    borderColor: "#1e293b",
                    borderRadius: "0.5rem"
                  }}
                  formatter={(value: number) => [`${value.toFixed(0)} cp`, "White eval"]}
                />
                <ReferenceLine y={0} stroke="#64748b" strokeDasharray="3 3" />
                <Line
                  type="monotone"
                  dataKey="evaluation"
                  stroke="#0ea5e9"
                  strokeWidth={2}
                  dot={false}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>
      </section>

      <section>
        <h4 className="pb-3 text-sm font-semibold uppercase tracking-wide text-slate-400">
          Move breakdown
        </h4>
        <div className="overflow-hidden rounded-lg border border-slate-800">
          <table className="min-w-full divide-y divide-slate-800 text-sm">
            <thead className="bg-slate-900/60 text-xs uppercase text-slate-400">
              <tr>
                <th className="px-4 py-2 text-left">#</th>
                <th className="px-4 py-2 text-left">Move</th>
                <th className="px-4 py-2 text-left">Class</th>
                <th className="px-4 py-2 text-left">Delta cp</th>
                <th className="px-4 py-2 text-left">Suggested line</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800">
              {report.moves.map((move) => (
                <MoveRow key={`${move.ply}-${move.uci}`} move={move} />
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}

function StatsGrid({ summary }: { summary: ReportSummary }) {
  const items = [
    { label: "Total moves", value: summary.totalMoves },
    { label: "Accuracy %", value: summary.averageCentipawnLoss?.toFixed(1) ?? "-" },
    { label: "Blunders", value: summary.totalBlunders },
    { label: "Mistakes", value: summary.totalMistakes },
    { label: "Inaccuracies", value: summary.totalInaccuracies },
    { label: "Great moves", value: summary.notables?.length ?? 0 }
  ];

  return (
    <div className="grid grid-cols-2 gap-3 rounded-lg border border-slate-800 bg-slate-950/40 p-4">
      {items.map((item) => (
        <div key={item.label} className="flex flex-col gap-1">
          <span className="text-xs uppercase tracking-wide text-slate-400">
            {item.label}
          </span>
          <span className="text-lg font-semibold text-white">{item.value}</span>
        </div>
      ))}
    </div>
  );
}

function MoveRow({ move }: { move: AnalyzedMove }) {
  const severityColor =
    move.classification === "blunder"
      ? "text-red-400"
      : move.classification === "mistake"
        ? "text-orange-400"
        : move.classification === "inaccuracy"
          ? "text-yellow-300"
          : "text-emerald-300";

  return (
    <tr className="bg-slate-950/60">
      <td className="px-4 py-2 font-mono text-slate-300">{move.moveNumber}</td>
      <td className="px-4 py-2">
        <div className="flex flex-col">
          <span className="font-medium text-white">{move.san}</span>
          <span className="text-xs text-slate-400">{move.uci}</span>
        </div>
      </td>
      <td className={`px-4 py-2 capitalize ${severityColor}`}>
        {move.classification}
      </td>
      <td className="px-4 py-2 text-slate-200">{move.delta.toFixed(0)}</td>
      <td className="px-4 py-2 text-slate-400">
        {move.bestLine?.slice(0, 4).join(" ") ?? "-"}
      </td>
    </tr>
  );
}
