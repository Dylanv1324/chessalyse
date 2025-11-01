import { Chess } from "chess.js";
import type { AnalyzePGNOptions, AnalyzeResult } from "./types";
import { StockfishClient } from "./stockfish-client";

const BLUNDER = 250;
const MISTAKE = 120;
const INACCURACY = 50;

export async function analyzePGN(options: AnalyzePGNOptions): Promise<AnalyzeResult> {
  if (!options.pgn.trim()) {
    throw new Error("Empty PGN supplied");
  }

  const stockfish = new StockfishClient(options.stockfishPath);
  const game = new Chess();
  const loaded = game.load_pgn(options.pgn, { sloppy: true });
  if (!loaded) {
    await stockfish.dispose();
    throw new Error("Unable to parse PGN");
  }

  const headers = game.header();
  const moves = game.history({ verbose: true });
  const analysisGame = new Chess();

  const evaluatedMoves = [] as AnalyzeResult["moves"];
  const evalSeries: AnalyzeResult["evalSeries"] = [];

  let accumulatedDelta = 0;

  for (let index = 0; index < moves.length; index++) {
    const move = moves[index];
    const moveNumber = Math.floor(index / 2) + 1;
    const ply = index + 1;

    const fenBefore = analysisGame.fen();
    const evaluation = await stockfish.evaluate(fenBefore, options.depth, options.multipv);
    const lineScore = evaluation.lines[0]?.score ?? 0;

    const bestLine = evaluation.lines[0]?.moves ?? [];
    analysisGame.move(move);
    const fenAfter = analysisGame.fen();
    const playedEval = await stockfish.evaluate(fenAfter, Math.max(6, options.depth - 2), 1);
    const playedScore = -(playedEval.lines[0]?.score ?? 0);

    const delta = lineScore - playedScore;
    accumulatedDelta += Math.abs(delta);

    const classification = classify(delta);

    evalSeries.push({
      ply,
      evaluation: move.color === "w" ? playedScore : -playedScore
    });

    evaluatedMoves.push({
      ply,
      moveNumber: buildMoveNumber(moveNumber, move.color),
      san: move.san,
      uci: move.from + move.to + (move.promotion ?? ""),
      color: move.color,
      bestLine,
      score: lineScore,
      playedScore,
      delta,
      classification
    });
  }

  await stockfish.dispose();

  const totalMoves = evaluatedMoves.length;

  const summary = {
    totalMoves,
    totalBlunders: evaluatedMoves.filter((m) => m.classification === "blunder").length,
    totalMistakes: evaluatedMoves.filter((m) => m.classification === "mistake").length,
    totalInaccuracies: evaluatedMoves.filter((m) => m.classification === "inaccuracy").length,
    averageCentipawnLoss: totalMoves > 0 ? accumulatedDelta / totalMoves : undefined,
    moves: evaluatedMoves,
    notables: evaluatedMoves
      .filter((m) => m.delta < -100)
      .map((m) => `${m.moveNumber} ${m.san}`),
    artifacts: {}
  } satisfies AnalyzeResult["summary"];

  return {
    opening: headers.Opening ?? null,
    summary,
    evalSeries,
    moves: evaluatedMoves
  };
}

function classify(delta: number) {
  const abs = Math.abs(delta);
  if (abs >= BLUNDER) return "blunder" as const;
  if (abs >= MISTAKE) return "mistake" as const;
  if (abs >= INACCURACY) return "inaccuracy" as const;
  return delta <= -80 ? "brilliant" : "good";
}

function buildMoveNumber(number: number, color: "w" | "b") {
  return color === "w" ? `${number}.` : `${number}...`;
}

export type { AnalyzeResult } from "./types";
