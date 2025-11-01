export const jobStatusEnum = {
  enumValues: ["queued", "running", "failed", "completed"] as const
};

export type JobStatus = (typeof jobStatusEnum.enumValues)[number];

export type ReportSummary = {
  totalMoves: number;
  totalBlunders: number;
  totalMistakes: number;
  totalInaccuracies: number;
  averageCentipawnLoss?: number;
  notables?: string[];
  moves: AnalyzedMove[];
  artifacts?: {
    pdfUrl?: string;
    pngUrl?: string;
  };
};

export type AnalyzedMove = {
  ply: number;
  moveNumber: string;
  san: string;
  uci: string;
  color: "w" | "b";
  bestLine?: string[];
  score: number;
  playedScore: number;
  delta: number;
  classification: "brilliant" | "good" | "inaccuracy" | "mistake" | "blunder";
};

export type AnalysisReport = {
  id: string;
  gameId: string;
  opening?: string | null;
  shareSlug: string;
  summary: ReportSummary;
  evalSeries: { ply: number; evaluation: number }[];
  moves: AnalyzedMove[];
  artifacts?: {
    pdfUrl?: string;
    pngUrl?: string;
  };
};

export type AnalysisProgressPayload = {
  jobId: string;
  status: JobStatus;
  progress: number;
  detail?: string;
  reportId?: string;
  shareSlug?: string;
};
