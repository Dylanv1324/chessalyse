import { z } from "zod";
import { jobStatusEnum } from "./types";

export const analyzeRequestSchema = z.object({
  pgn: z.string().min(12, "PGN too short").max(500000, "PGN too large"),
  depth: z.number().int().min(8).max(24).default(12).optional(),
  multipv: z.number().int().min(1).max(5).default(3).optional()
});

export const analysisProgressSchema = z.object({
  jobId: z.string(),
  status: z.enum(jobStatusEnum.enumValues),
  progress: z.number().min(0).max(100),
  detail: z.string().optional(),
  reportId: z.string().optional(),
  shareSlug: z.string().optional()
});
