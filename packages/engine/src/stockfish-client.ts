import { spawn } from "node:child_process";
import { once } from "node:events";
import type { EngineEvaluation, EngineLine } from "./types";
import pino from "pino";

const logger = pino({ name: "stockfish", level: process.env.LOG_LEVEL ?? "info" });

export class StockfishClient {
  private process: ReturnType<typeof spawn>;
  private ready: Promise<void>;

  constructor(private readonly stockfishPath: string) {
    this.process = spawn(this.stockfishPath, [], { stdio: "pipe" });
    this.process.on("error", (err) => logger.error({ err }, "Stockfish spawn error"));
    this.process.stderr?.on("data", (chunk) =>
      logger.warn({ chunk: chunk.toString() }, "Stockfish stderr")
    );

    this.ready = this.initialize();
  }

  private async initialize() {
    this.send("uci");
    await this.waitFor("uciok");
    this.send("setoption name Threads value 1");
    this.send("isready");
    await this.waitFor("readyok");
  }

  private send(command: string) {
    logger.debug({ command }, "Sending to Stockfish");
    this.process.stdin?.write(`${command}\n`);
  }

  private waitFor(token: string): Promise<void> {
    return new Promise((resolve, reject) => {
      const onData = (chunk: Buffer) => {
        const text = chunk.toString();
        if (text.includes(token)) {
          this.process.stdout?.off("data", onData);
          resolve();
        }
      };
      this.process.stdout?.on("data", onData);
      this.process.once("exit", (code) => {
        reject(new Error(`Stockfish exited early with code ${code}`));
      });
    });
  }

  async evaluate(fen: string, depth: number, multipv: number): Promise<EngineEvaluation> {
    await this.ready;

    const lines = new Map<number, EngineLine>();
    const dataListener = (chunk: Buffer) => {
      chunk
        .toString()
        .split("\n")
        .forEach((line) => {
          if (!line.startsWith("info")) return;
          const parsed = parseInfoLine(line);
          if (!parsed) return;
          if (parsed.multipv <= multipv) {
            lines.set(parsed.multipv, parsed);
          }
        });
    };

    this.process.stdout?.on("data", dataListener);

    this.send(`ucinewgame`);
    this.send(`position fen ${fen}`);
    this.send(`go depth ${depth} multipv ${multipv}`);

    await new Promise<void>((resolve, reject) => {
      const onData = (chunk: Buffer) => {
        const text = chunk.toString();
        if (text.startsWith("bestmove")) {
          this.process.stdout?.off("data", onData);
          resolve();
        }
      };
      this.process.stdout?.once("data", onData);
      this.process.once("exit", (code) => {
        reject(new Error(`Stockfish exited unexpectedly ${code}`));
      });
    });

    this.process.stdout?.off("data", dataListener);

    if (lines.size === 0) {
      throw new Error("Failed to obtain evaluation from Stockfish");
    }

    return { lines: Array.from(lines.values()).sort((a, b) => a.multipv - b.multipv) };
  }

  async dispose() {
    this.send("quit");
    await once(this.process, "close").catch(() => undefined);
  }
}

function parseInfoLine(line: string): EngineLine | null {
  const segments = line.trim().split(/\s+/);

  const mpIndex = segments.indexOf("multipv");
  const scoreIndex = segments.indexOf("score");
  const pvIndex = segments.indexOf("pv");

  if (mpIndex === -1 || scoreIndex === -1 || pvIndex === -1) {
    return null;
  }

  const multipv = Number(segments[mpIndex + 1]);
  const scoreType = segments[scoreIndex + 1];
  const scoreValue = Number(segments[scoreIndex + 2]);
  const pvMoves = segments.slice(pvIndex + 1);

  return {
    multipv,
    moves: pvMoves,
    score: convertScore(scoreType as "cp" | "mate", scoreValue)
  };
}

function convertScore(type: "cp" | "mate", value: number) {
  if (type === "mate") {
    const sign = Math.sign(value) || 1;
    return sign * (100000 - Math.abs(value) * 1000);
  }
  return value;
}
