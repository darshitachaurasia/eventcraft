import express, { Router } from "express";
import { createAuthController } from "../controllers/auth.ts";

export function createAuthRouter({
  register,
}: ReturnType<typeof createAuthController>) {
  const router = Router();
  router.post("/register", express.json({ limit: "8kb" }), register);
  return router;
}
