import type { RequestHandler } from "express";

export function createCorsMiddleware(
  allowedOrigins: readonly string[] = [
    "http://127.0.0.1:5173",
    "http://localhost:5173",
  ],
): RequestHandler {
  const origins = new Set(allowedOrigins);

  return (req, res, next) => {
    const origin = req.headers.origin;
    if (origin && origins.has(origin)) {
      res.set("Access-Control-Allow-Origin", origin);
      res.set("Vary", "Origin");
      res.set("Access-Control-Allow-Methods", "GET,POST,PUT,DELETE,OPTIONS");
      res.set(
        "Access-Control-Allow-Headers",
        "authorization,accept,content-type",
      );
    }

    if (req.method === "OPTIONS" && origin && origins.has(origin)) {
      res.status(204).end();
      return;
    }

    next();
  };
}
