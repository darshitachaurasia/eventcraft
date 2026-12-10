import jwt from "jsonwebtoken";
import { z } from "zod";

const issuer = "eventcraft";
const audience = "eventcraft-api";
const algorithm = "HS256";
export const accessTokenLifetimeSeconds = 15 * 60;
const userId = z.uuid();

export function issueAccessToken(userId: string, key: Buffer) {
  return jwt.sign({}, key, {
    algorithm,
    issuer,
    audience,
    subject: userId,
    expiresIn: accessTokenLifetimeSeconds,
  });
}

export function verifyAccessToken(token: string, key: Buffer): string | null {
  try {
    const claims = jwt.verify(token, key, {
      algorithms: [algorithm],
      issuer,
      audience,
    });
    if (typeof claims === "string" || !Number.isSafeInteger(claims.exp))
      return null;
    const subject = userId.safeParse(claims.sub);
    return subject.success ? subject.data : null;
  } catch (error) {
    if (error instanceof jwt.JsonWebTokenError) return null;
    throw error;
  }
}
