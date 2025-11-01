export type EngineLine = {
  multipv: number;
  moves: string[];
  score: number;
};

export type EngineEvaluation = {
  lines: EngineLine[];
};

export type AnalyzePGNOptions = {
  pgn: string;
  depth: number;
  multipv: number;
  stockfishPath: string;
};

export type EvaluatedMove = {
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

export type AnalyzeResult = {
  opening?: string | null;
  summary: {
    totalMoves: number;
    totalBlunders: number;
    totalMistakes: number;
    totalInaccuracies: number;
    averageCentipawnLoss?: number;
    notables?: string[];
    moves: EvaluatedMove[];
    artifacts?: {
      pdfUrl?: string;
      pngUrl?: string;
    };
  };
  evalSeries: { ply: number; evaluation: number }[];
  moves: EvaluatedMove[];
};
