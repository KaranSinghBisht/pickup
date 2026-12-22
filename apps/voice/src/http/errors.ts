import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { AppError, describeError } from "../errors.js";

const body = (code: string, message: string) => ({ error: { code, message } });

function statusOf(error: unknown): number {
  const status = error instanceof Error && "statusCode" in error ? error.statusCode : null;
  return typeof status === "number" ? status : 500;
}

/** Every failure leaves in the shape the web app expects, and only safe messages leave at all. */
export function addErrorHandling(app: FastifyInstance): void {
  app.setErrorHandler((error, request, reply) => {
    if (error instanceof AppError) return reply.status(error.status).send(body(error.code, error.message));
    if (error instanceof z.ZodError) {
      return reply.status(400).send(body("bad_request", error.issues[0]?.message ?? "Check what you entered and try again."));
    }
    const status = statusOf(error);
    if (status < 500) return reply.status(status).send(body("bad_request", "That request couldn't be read."));
    request.log.error({ problem: describeError(error) }, "A request failed");
    return reply.status(500).send(body("server_error", "Something went wrong on our side. Please try again."));
  });
  app.setNotFoundHandler((_request, reply) => reply.status(404).send(body("not_found", "That doesn't exist.")));
}
