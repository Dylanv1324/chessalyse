import fastify from "fastify";
import websocket from "@fastify/websocket";
import cors from "@fastify/cors";
import helmet from "@fastify/helmet";
import rateLimit from "@fastify/rate-limit";
import pino from "pino";
import { env } from "./env";
import { prisma } from "./prisma";
import { analysisQueue, queueEvents, redisPublisher } from "./queue";
import { setupWebsocket } from "./ws";
import {
  analyzeRequestSchema,
  analysisProgressSchema,
  type AnalysisReport,
  type AnalysisProgressPayload
} from "@wintrbetter/shared";

const logger = pino({ level: process.env.LOG_LEVEL ?? "info" });

const app = fastify({
  logger
});

await app.register(websocket);
await app.register(cors, { origin: true, credentials: true });
await app.register(helmet, { global: true });
await app.register(rateLimit, {
  max: 20,
  timeWindow: "1 minute",
  allowList: ["127.0.0.1"]
});

setupWebsocket(app);

app.get("/healthz", async () => ({ status: "ok" }));
app.get("/readyz", async () => {
  await prisma.$queryRaw`SELECT 1`;
  return { status: "ready" };
});

app.post("/api/analyze", async (request, reply) => {
  const payload = analyzeRequestSchema.parse(request.body);
  const game = await prisma.game.create({
    data: {
      source: "UPLOAD",
      rawPgn: payload.pgn
    }
  });

  const job = await prisma.job.create({
    data: {
      gameId: game.id,
      status: "QUEUED",
      progress: 0
    }
  });

  await analysisQueue.add(
    "analysis",
    {
      jobId: job.id,
      gameId: game.id,
      options: {
        depth: payload.depth ?? 12,
        multipv: payload.multipv ?? 3
      }
    },
    {
      jobId: job.id,
      removeOnComplete: false,
      removeOnFail: false
    }
  );

  reply.code(202).send({ jobId: job.id });
});

app.get("/api/jobs/:id", async (request, reply) => {
  const id = (request.params as { id: string }).id;
  const job = await prisma.job.findUnique({ where: { id } });
  if (!job) {
    reply.code(404).send({ message: "Not found" });
    return;
  }

  reply.send({
    jobId: job.id,
    status: job.status.toLowerCase(),
    progress: job.progress,
    reportId: job.reportId ?? null,
    shareSlug: job.shareSlug ?? null
  });
});

app.get("/api/reports/:id", async (request, reply) => {
  const id = (request.params as { id: string }).id;
  const report = await prisma.report.findUnique({ where: { id } });
  if (!report) {
    reply.code(404).send({ message: "Not found" });
    return;
  }

  const data = buildReportPayload(report);
  reply.send(data);
});

app.get("/api/reports/share/:slug", async (request, reply) => {
  const slug = (request.params as { slug: string }).slug;
  const report = await prisma.report.findUnique({ where: { shareSlug: slug } });
  if (!report) {
    reply.code(404).send({ message: "Not found" });
    return;
  }

  const data = buildReportPayload(report);
  reply.send(data);
});

queueEvents.on("active", async ({ jobId }) => {
  await sendProgress(jobId, { status: "running", progress: 5, detail: "Worker picked up job." });
});

queueEvents.on("completed", async ({ jobId }) => {
  const job = await prisma.job.findUnique({ where: { id: jobId } });
  if (!job) return;
  await sendProgress(jobId, {
    status: "completed",
    progress: 100,
    reportId: job.reportId ?? undefined,
    shareSlug: job.shareSlug ?? undefined,
    detail: "Report ready."
  });
});

queueEvents.on("failed", async ({ jobId, failedReason }) => {
  await prisma.job.update({
    where: { id: jobId },
    data: { status: "FAILED", error: failedReason }
  });
  await sendProgress(jobId, {
    status: "failed",
    progress: 100,
    detail: failedReason ?? "Worker failed"
  });
});

async function sendProgress(jobId: string, payload: Partial<AnalysisProgressPayload>) {
  const message = analysisProgressSchema.parse({
    jobId,
    status: payload.status ?? "running",
    progress: payload.progress ?? 0,
    reportId: payload.reportId,
    shareSlug: payload.shareSlug,
    detail: payload.detail
  });
  await redisPublisher.publish("analysis:progress", JSON.stringify(message));
}

function buildReportPayload(report: {
  id: string;
  gameId: string;
  summaryJson: unknown;
  evalSeries: unknown;
  opening: string | null;
  shareSlug: string;
  createdAt: Date;
}) {
  const summary = (report.summaryJson ?? {}) as AnalysisReport["summary"];
  const evalSeries = (report.evalSeries ?? []) as AnalysisReport["evalSeries"];
  const artifacts = summary.artifacts ?? {};
  return {
    id: report.id,
    gameId: report.gameId,
    opening: report.opening,
    shareSlug: report.shareSlug,
    summary,
    evalSeries,
    moves: summary.moves ?? [],
    artifacts
  } as AnalysisReport;
}

const start = async () => {
  try {
    await app.listen({ port: env.PORT, host: "0.0.0.0" });
    app.log.info(`API listening on port ${env.PORT}`);
  } catch (error) {
    app.log.error(error);
    process.exit(1);
  }
};

start();
