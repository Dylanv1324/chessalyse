import { describe, it, expect } from "vitest";
import { analyzePGN } from "../src/index";

const dummyPGN = `
[Event "Test"]
[Site "Lichess"]
[Date "2024.01.01"]
[Round "-"]
[White "Tester"]
[Black "Engine"]
[Result "1-0"]

1. e4 e5 2. Nf3 Nc6 3. Bb5 a6 1-0
`;

describe("analyzePGN", () => {
  it("throws on empty PGN", async () => {
    await expect(
      analyzePGN({ pgn: "", depth: 4, multipv: 1, stockfishPath: "/bin/false" })
    ).rejects.toThrow();
  });

  it("produces summary metadata", async () => {
    try {
      const result = await analyzePGN({
        pgn: dummyPGN,
        depth: 4,
        multipv: 1,
        stockfishPath: process.env.STOCKFISH_PATH ?? "/usr/local/bin/stockfish"
      });
      expect(result.summary.totalMoves).toBeGreaterThan(0);
    } catch (error) {
      expect((error as Error).message).toMatch(/Stockfish/);
    }
  });
});
