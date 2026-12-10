import express from "express";
import { healthRouter } from "./routes/health.ts";

export function createApp() {
  const app = express();
  app.disable("x-powered-by");
  app.use("/api", healthRouter);
  return app;
}
