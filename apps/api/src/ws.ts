import type { FastifyInstance } from "fastify";
import type { WebSocket } from "@fastify/websocket";
import { redisSubscriber } from "./queue";
import { analysisProgressSchema } from "@wintrbetter/shared";

type Client = {
  socket: WebSocket;
  jobId: string;
};

export function setupWebsocket(fastify: FastifyInstance) {
  const clients = new Map<string, Set<Client>>();

  const subscribe = () => {
    redisSubscriber.on("message", (_channel, message) => {
      try {
        const payload = analysisProgressSchema.parse(JSON.parse(message));
        const listeners = clients.get(payload.jobId);
        if (!listeners) return;
        for (const client of listeners) {
          if (client.socket.readyState === client.socket.OPEN) {
            client.socket.send(JSON.stringify(payload));
          }
        }
      } catch (error) {
        fastify.log.error({ error, message }, "Unable to broadcast progress payload");
      }
    });

    redisSubscriber.subscribe("analysis:progress").catch((error) => {
      fastify.log.error({ error }, "Failed to subscribe to progress channel");
    });
  };

  subscribe();

  fastify.get(
    "/ws",
    { websocket: true },
    (connection, req) => {
      const url = new URL(req.raw.url ?? "", "http://localhost");
      const jobId = url.searchParams.get("jobId");
      if (!jobId) {
        connection.socket.close(4001, "jobId required");
        return;
      }

      const client: Client = { socket: connection.socket, jobId };
      if (!clients.has(jobId)) {
        clients.set(jobId, new Set());
      }
      clients.get(jobId)?.add(client);

      connection.socket.on("close", () => {
        clients.get(jobId)?.delete(client);
        if (clients.get(jobId)?.size === 0) {
          clients.delete(jobId);
        }
      });
    }
  );
}
