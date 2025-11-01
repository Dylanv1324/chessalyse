import { Worker, QueueScheduler } from "bullmq";
import Redis from "ioredis";
import { PrismaClient, JobStatus } from "@prisma/client";
import pino from "pino";
import { nanoid } from "nanoid";
import os from "node:os";
import { env } from "./env";
import { buildReportPdf } from "./exporter";
import { analyzePGN } from "@wintrbetter/engine";
import {
  analysisProgressSchema,
  jobStatusEnum,
  type AnalysisReport
} from "@wintrbetter/shared";
import { Client as MinioClient } from "minio";

const logger = pino({ name: "worker", level: process.env.LOG_LEVEL ?? "info" });

const prisma = new PrismaClient();
const redis = new Redis(env.REDIS_URL);
const queueScheduler = new QueueScheduler("analysis", { connection: redis });

await queueScheduler.waitUntilReady();

const minio = new MinioClient({
  endPoint: env.S3_ENDPOINT.replace(/^https?:\/\//, "").split(":")[0],
  port: Number(env.S3_ENDPOINT.split(":").pop()?.replace(/[^0-9]/g, "") ?? "9000"),
  useSSL: env.S3_ENDPOINT.startsWith("https"),
  accessKey: env.S3_ACCESS_KEY,
  secretKey: env.S3_SECRET_KEY,
  region: env.S3_REGION
});

const cpuCount = os.cpus()?.length ?? 2;

const worker = new Worker(
  "analysis",
  async (job) => {
    logger.info({ jobId: job.id }, "Starting analysis job");

    await updateJob(job.id, { status: JobStatus.RUNNING, progress: 5 });

    const game = await prisma.game.findUnique({ where: { id: job.data.gameId } });
    if (!game) {
      throw new Error("Game not found");
    }

    publish(job.id, { status: "running", progress: 10, detail: "Parsing PGN" });

    const analysis = await analyzePGN({
      pgn: game.rawPgn,
      depth: job.data.options.depth,
      multipv: job.data.options.multipv,
      stockfishPath: env.STOCKFISH_PATH
    });

    publish(job.id, { status: "running", progress: 70, detail: "Generating exports" });

    const shareSlug = nanoid(10);
    const report = await prisma.report.create({
      data: {
        gameId: game.id,
        opening: analysis.opening ?? null,
        shareSlug,
        summaryJson: analysis.summary,
        evalSeries: analysis.evalSeries
      }
    });

    const pdfBuffer = await buildReportPdf({
      ...analysis,
      shareSlug: report.shareSlug,
      id: report.id,
      gameId: report.gameId,
      artifacts: {}
    } satisfies AnalysisReport);

    const pdfObjectKey = `${report.shareSlug}/report.pdf`;
    await minio.putObject(env.S3_BUCKET, pdfObjectKey, pdfBuffer, {
      "Content-Type": "application/pdf"
    });

    const publicBase = env.S3_PUBLIC_URL?.replace(/\/$/, "") ?? `${env.S3_ENDPOINT}/${env.S3_BUCKET}`;
    analysis.summary.artifacts = {
      pdfUrl: `${publicBase}/${pdfObjectKey}`
    };

    await prisma.report.update({
      where: { id: report.id },
      data: { summaryJson: analysis.summary }
    });

    await updateJob(job.id, {
      status: JobStatus.COMPLETED,
      progress: 100,
      reportId: report.id,
      shareSlug: report.shareSlug
    });

    publish(job.id, {
      status: "completed",
      progress: 100,
      reportId: report.id,
      shareSlug: report.shareSlug,
      detail: "Report ready"
    });

    logger.info({ jobId: job.id, reportId: report.id }, "Analysis complete");

    return { reportId: report.id };
  },
  {
    connection: redis,
    concurrency: Math.max(1, cpuCount - 1)
  }
);

worker.on("progress", (job, progress) => {
  publish(job.id, { status: "running", progress: Number(progress) });
});

worker.on("failed", async (job, error) => {
  logger.error({ jobId: job?.id, error }, "Job failed");
  if (job?.id) {
    await updateJob(job.id, { status: JobStatus.FAILED, progress: 100, error: error?.message });
    publish(job.id, {
      status: "failed",
      progress: 100,
      detail: error?.message ?? "Worker failed"
    });
  }
});

worker.on("completed", (job) => {
  logger.info({ jobId: job.id }, "Job completed");
});

async function updateJob(
  jobId: string,
  data: Partial<{
    status: JobStatus;
    progress: number;
    reportId: string;
    shareSlug: string;
    error: string;
  }>
) {
  await prisma.job.update({
    where: { id: jobId },
    data
  });
}

function publish(
  jobId: string,
  payload: {
    status: (typeof jobStatusEnum.enumValues)[number];
    progress: number;
    detail?: string;
    reportId?: string;
    shareSlug?: string;
  }
) {
  const message = analysisProgressSchema.parse({
    jobId,
    status: payload.status,
    progress: payload.progress,
    detail: payload.detail,
    reportId: payload.reportId,
    shareSlug: payload.shareSlug
  });
  return redis.publish("analysis:progress", JSON.stringify(message));
}

process.on("SIGTERM", async () => {
  logger.info("SIGTERM received, shutting down gracefully");
  await worker.close();
  await prisma.$disconnect();
  await redis.quit();
  process.exit(0);
});
