import express, { Router } from "express";
import { rateLimit } from "express-rate-limit";
import type { createAuthController } from "../controllers/auth.ts";

function limitAuthRequests(limit: number) {
  return rateLimit({
    windowMs: 15 * 60 * 1000,
    limit,
    standardHeaders: "draft-8",
    legacyHeaders: false,
    message: {
      error: {
        code: "RATE_LIMITED",
        message: "Too many requests. Try again later.",
      },
    },
  });
}

export function createAuthRouter({
  register,
  login,
}: ReturnType<typeof createAuthController>) {
  const router = Router();
  const parseJson = express.json({ limit: "8kb" });
  router.use((_req, res, next) => {
    res.set("Cache-Control", "no-store");
    next();
  });
  router.post("/register", limitAuthRequests(10), parseJson, register);
  router.post("/login", limitAuthRequests(30), parseJson, login);
  return router;
}
