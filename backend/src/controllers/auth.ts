import type { RequestHandler } from "express";
import type { createAuthService } from "../services/auth.ts";
import { parseCredentials } from "../validators/credentials.ts";

export function createAuthController(
  auth: ReturnType<typeof createAuthService>,
) {
  const register: RequestHandler = async (req, res) => {
    const { email, password } = parseCredentials(req.body);
    const user = await auth.register(email, password);
    res.status(201).json({ user });
  };

  const login: RequestHandler = async (req, res) => {
    const { email, password } = parseCredentials(req.body);
    res.json(await auth.login(email, password));
  };

  return { register, login };
}
