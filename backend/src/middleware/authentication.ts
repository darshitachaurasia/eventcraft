import type { RequestHandler } from "express";
import type {
  createUserRepository,
  PublicUser,
} from "../repositories/users.ts";

declare module "express-serve-static-core" {
  interface Request {
    authUser?: PublicUser;
  }
}

export function createAuthentication(
  _users: ReturnType<typeof createUserRepository>,
  _jwtKey: Buffer,
): RequestHandler {
  return (_req, _res, next) => next();
}

export const requireAdmin: RequestHandler = (_req, _res, next) => next();
