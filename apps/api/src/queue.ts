import { Queue, QueueEvents } from "bullmq";
import Redis from "ioredis";
import { env } from "./env";

const connection = new Redis(env.REDIS_URL, { maxRetriesPerRequest: null });

export const analysisQueue = new Queue("analysis", { connection });
export const queueEvents = new QueueEvents("analysis", { connection });

export const redisPublisher = new Redis(env.REDIS_URL);
export const redisSubscriber = new Redis(env.REDIS_URL);

await queueEvents.waitUntilReady();
