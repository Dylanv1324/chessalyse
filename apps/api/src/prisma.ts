import { PrismaClient } from "@prisma/client";
import pino from "pino";

declare global {
  // eslint-disable-next-line no-var
  var prisma: PrismaClient | undefined;
}

const logger = pino({ name: "prisma", level: process.env.LOG_LEVEL ?? "info" });

export const prisma =
  globalThis.prisma ??
  new PrismaClient({
    log: ["error", "warn"].map((level) => ({ emit: "event", level }))
  });

prisma.$on("warn", (event) => logger.warn(event, "Prisma warning"));
prisma.$on("error", (event) => logger.error(event, "Prisma error"));

if (process.env.NODE_ENV !== "production") {
  globalThis.prisma = prisma;
}
