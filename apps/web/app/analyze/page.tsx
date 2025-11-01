"use client";

import { useEffect, useMemo, useState } from "react";
import { useSearchParams, useRouter } from "next/navigation";
import type { AnalysisProgressPayload } from "@wintrbetter/shared";
import { Card } from "../../components/ui/card";
import { Button } from "../../components/ui/button";
import { getApiBaseUrl, getWsBaseUrl } from "../../lib/config";
import { fetchJobStatus } from "../../lib/api";

type ProgressState = AnalysisProgressPayload & { receivedAt: number };

export default function AnalyzePage() {
  const params = useSearchParams();
  const router = useRouter();
  const jobId = params.get("jobId") ?? "";
  const [progress, setProgress] = useState<ProgressState | null>(null);
  const [error, setError] = useState<string | null>(null);
  const wsUrl = useMemo(() => {
    if (!jobId) {
      return null;
    }
    const base = getWsBaseUrl();
    const separator = base.includes("?") ? "&" : "?";
    return `${base}${separator}jobId=${encodeURIComponent(jobId)}`;
  }, [jobId]);

  useEffect(() => {
    if (!jobId || !wsUrl) {
      return;
    }

    const ws = new WebSocket(wsUrl);

    ws.onmessage = (event) => {
      try {
        const data = JSON.parse(event.data.toString()) as AnalysisProgressPayload;
        setProgress({ ...data, receivedAt: Date.now() });

        if (data.status === "completed" && data.shareSlug) {
          router.replace(`/report/${data.shareSlug}`);
        }
      } catch (err) {
        console.error("Failed to parse ws payload", err);
      }
    };

    ws.onerror = (evt) => {
      console.error("WebSocket error", evt);
      setError("Realtime updates interrupted. Falling back to polling.");
    };

    return () => ws.close();
  }, [jobId, wsUrl, router]);

  useEffect(() => {
    if (!jobId) {
      return;
    }

    const interval = setInterval(async () => {
      try {
        const status = await fetchJobStatus(jobId);
        setProgress({
          ...status,
          jobId,
          receivedAt: Date.now()
        });
        if (status.status === "completed" && status.shareSlug) {
          router.replace(`/report/${status.shareSlug}`);
        }
      } catch (err) {
        console.error(err);
      }
    }, 5000);

    return () => clearInterval(interval);
  }, [jobId, router]);

  if (!jobId) {
    return (
      <Card>
        <div className="space-y-4">
          <h2 className="text-xl font-semibold text-white">Missing Job ID</h2>
          <p className="text-sm text-slate-300">
            Provide a valid job identifier. Head back to the landing page and submit a PGN.
          </p>
          <Button onClick={() => router.push("/")}>Return home</Button>
        </div>
      </Card>
    );
  }

  return (
    <Card>
      <div className="space-y-6">
        <div>
          <h2 className="text-xl font-semibold text-white">Analysis in progress</h2>
          <p className="text-sm text-slate-300">
            Job <code className="bg-slate-900 px-1 py-0.5">{jobId}</code> is queued in Redis.
            Keep this page open to follow Stockfish progress in real time.
          </p>
        </div>

        <div className="flex flex-col gap-2 rounded-lg border border-slate-800 bg-slate-900/70 p-4">
          <span className="text-sm text-slate-400">Status</span>
          <span className="text-lg font-semibold text-white">
            {progress?.status ?? "queued"}
          </span>
          <div>
            <span className="text-sm text-slate-400">Progress</span>
            <div className="mt-2 h-2 w-full overflow-hidden rounded bg-slate-800">
              <div
                className="h-full bg-primary transition-all duration-500 ease-out"
                style={{ width: `${progress?.progress ?? 0}%` }}
              />
            </div>
            <span className="mt-1 block text-xs text-slate-500">
              Updated {progress ? new Date(progress.receivedAt).toLocaleTimeString() : "-"}
            </span>
          </div>
          {progress?.detail && (
            <p className="text-sm text-slate-300">{progress.detail}</p>
          )}
          {error && <p className="text-sm text-red-400">{error}</p>}
        </div>

        <div className="text-xs text-slate-500">
          If you navigate away, we'll email the share link (when configured) once complete.
          Job data resides in Postgres, artifacts in MinIO.
        </div>
      </div>
    </Card>
  );
}
