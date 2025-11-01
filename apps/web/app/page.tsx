"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { zodResolver } from "@hookform/resolvers/zod";
import {
  analyzeRequestSchema,
  type AnalyzeRequest
} from "@wintrbetter/shared";
import { submitAnalysis } from "../lib/api";
import { Button } from "../components/ui/button";
import { Card } from "../components/ui/card";

const formSchema = analyzeRequestSchema.extend({
  email: z.string().email("Email required for notification").optional()
});

export default function HomePage() {
  const router = useRouter();
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const {
    register,
    handleSubmit,
    formState: { errors }
  } = useForm<AnalyzeRequest & { email?: string }>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      pgn: samplePGN.trim(),
      depth: 12,
      multipv: 3
    }
  });

  const onSubmit = async (values: AnalyzeRequest & { email?: string }) => {
    setError(null);
    setSubmitting(true);
    try {
      const response = await submitAnalysis(values);
      router.push(`/analyze?jobId=${response.jobId}`);
    } catch (err) {
      console.error(err);
      setError(
        err instanceof Error ? err.message : "Failed to enqueue analysis."
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="grid gap-6 lg:grid-cols-[3fr,2fr]">
      <Card>
        <form className="flex flex-col gap-4" onSubmit={handleSubmit(onSubmit)}>
          <label className="flex flex-col gap-2">
            <span className="text-sm font-semibold text-slate-200">
              PGN Input
            </span>
            <textarea
              {...register("pgn")}
              rows={18}
              className="w-full rounded-md border border-slate-700 bg-slate-900 p-3 font-mono text-xs text-slate-200 focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/50"
              placeholder="Paste a full PGN game here"
            />
            {errors.pgn && (
              <span className="text-xs text-red-400">
                {errors.pgn.message?.toString()}
              </span>
            )}
          </label>

          <div className="grid gap-4 sm:grid-cols-2">
            <label className="flex flex-col gap-2">
              <span className="text-sm font-semibold text-slate-200">
                Depth
              </span>
              <input
                type="number"
                min={8}
                max={24}
                {...register("depth", { valueAsNumber: true })}
                className="w-full rounded-md border border-slate-700 bg-slate-900 p-2 text-sm text-slate-200 focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/50"
              />
              {errors.depth && (
                <span className="text-xs text-red-400">
                  {errors.depth.message?.toString()}
                </span>
              )}
            </label>

            <label className="flex flex-col gap-2">
              <span className="text-sm font-semibold text-slate-200">
                MultiPV
              </span>
              <input
                type="number"
                min={1}
                max={5}
                {...register("multipv", { valueAsNumber: true })}
                className="w-full rounded-md border border-slate-700 bg-slate-900 p-2 text-sm text-slate-200 focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/50"
              />
              {errors.multipv && (
                <span className="text-xs text-red-400">
                  {errors.multipv.message?.toString()}
                </span>
              )}
            </label>
          </div>

          <div className="flex items-start gap-2">
            <input
              type="email"
              placeholder="Optional notification email"
              {...register("email")}
              className="w-full rounded-md border border-slate-700 bg-slate-900 p-2 text-sm text-slate-200 focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/50"
            />
            <Button type="submit" disabled={submitting}>
              {submitting ? "Queueing..." : "Analyze"}
            </Button>
          </div>

          {error && <p className="text-sm text-red-400">{error}</p>}

          <p className="text-xs text-slate-500">
            We queue jobs via Redis + BullMQ, power them with Stockfish, and
            stream updates through WebSockets. Expect a few seconds per game at
            depth 12.
          </p>
        </form>
      </Card>

      <aside className="flex flex-col gap-4 rounded-lg border border-slate-800 bg-slate-900/60 p-5 text-sm text-slate-300">
        <h2 className="text-lg font-semibold text-slate-100">
          How it works
        </h2>
        <ol className="flex list-decimal flex-col gap-3 pl-5">
          <li>
            Upload or paste a PGN. We validate client + server side with Zod to
            guard the queue.
          </li>
          <li>
            The API persists the game in Postgres, enqueues a BullMQ job, and
            streams status via Redis pub/sub.
          </li>
          <li>
            Worker containers run Stockfish in strict mode, classify blunders,
            and export a PDF to MinIO for sharing.
          </li>
          <li>
            Once complete, we redirect you to the permanent report URL.
          </li>
        </ol>
        <p>
          Want to self-host? Scroll to the README for Ubuntu setup, TLS via
          Cloudflare, and operational tips.
        </p>
      </aside>
    </div>
  );
}

const samplePGN = `
[Event "F/S Return Match"]
[Site "Belgrade, Serbia JUG"]
[Date "1992.11.04"]
[Round "29"]
[White "Fischer, Robert J."]
[Black "Spassky, Boris V."]
[Result "1/2-1/2"]

1. e4 e5 2. Nf3 Nc6 3. Bb5 a6 4. Ba4 Nf6 5. O-O Be7 6. Re1 b5
7. Bb3 d6 8. c3 O-O 9. h3 Nb8 10. d4 Nbd7 11. c4 c6 12. cxb5 axb5
13. Nc3 Bb7 14. Bg5 b4 15. Na4 c5 16. dxe5 Nxe4 17. Bxe7 Qxe7
18. exd6 Qf6 19. Rc1 Rfe8 20. Bd5 Bxd5 21. Qxd5 Rxa4 22. b3 Rxa2
23. Rxe4 Rxe4 24. Qxe4 Qxd6 25. Qe8+ Nf8 26. Qe5 Qxe5 27. Nxe5 Rb2
28. Rxc5 Rxb3 29. Rc8 f6 30. Nd7 Rb1+ 31. Kh2 Kf7 32. Nxf8 b3
33. Nxh7 b2 34. Rb8 Kg6 35. Nf8+ Kf7 36. Nd7 Ke7 37. Nc5 Kd6
38. Na4 Ra1 39. Nxb2 Ke5 40. Rb7 g5 41. Nd3+ Ke4 42. Nc5+ Kf5
43. Rb6 Kg6 44. Ne4 1/2-1/2
`;
