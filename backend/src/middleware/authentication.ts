import type { Request, RequestHandler } from "express";
import { AppError } from "../errors/app-error.ts";
import type {
  createUserRepository,
  PublicUser,
} from "../repositories/users.ts";
import { verifyAccessToken } from "../utils/access-token.ts";

declare module "express-serve-static-core" {
  interface Request {
    authUser?: PublicUser;
  }
}

export function createAuthentication(
  users: Pick<ReturnType<typeof createUserRepository>, "findPublicById">,
  jwtKey: Buffer,
): RequestHandler {
  return async (req, _res, next) => {
    const token = req.get("Authorization")?.match(/^Bearer +(\S+)$/i)?.[1];
    const userId = token && verifyAccessToken(token, jwtKey);
    if (!userId) throw unauthenticated();

    const user = await users.findPublicById(userId);
    if (!user) throw unauthenticated();

    req.authUser = user;
    next();
  };
}

export const requireAdmin: RequestHandler = (req, _res, next) => {
  if (authenticatedUser(req).role !== "ADMIN") {
    throw new AppError("FORBIDDEN", "Administrator access is required.");
  }
  next();
};

export function authenticatedUser(req: Request) {
  if (!req.authUser) throw unauthenticated();
  return req.authUser;
}

function unauthenticated() {
  return new AppError("UNAUTHENTICATED", "A valid access token is required.");
}
