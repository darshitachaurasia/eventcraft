import express, { Router } from "express";
import { createAuthController } from "../controllers/auth.ts";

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
  router.post("/register", parseJson, register);
  router.post("/login", parseJson, login);
  return router;
}
