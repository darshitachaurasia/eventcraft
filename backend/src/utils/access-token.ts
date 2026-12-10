import jwt from "jsonwebtoken";

const issuer = "eventcraft";
const audience = "eventcraft-api";
const algorithm = "HS256";
export const accessTokenLifetimeSeconds = 15 * 60;

export function issueAccessToken(userId: string, key: Buffer) {
  return jwt.sign({}, key, {
    algorithm,
    issuer,
    audience,
    subject: userId,
    expiresIn: accessTokenLifetimeSeconds,
  });
}
