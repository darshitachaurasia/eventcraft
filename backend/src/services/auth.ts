import bcrypt from "bcrypt";
import { AppError } from "../errors/app-error.ts";
import type { createUserRepository } from "../repositories/users.ts";
import {
  accessTokenLifetimeSeconds,
  issueAccessToken,
} from "../utils/access-token.ts";

const bcryptWorkFactor = 12;
// Give an unknown email a comparison at the same cost as a registered account.
const dummyHash =
  "$2b$12$4dvFkOseUD7dfmJKG/jjEOJLvM.SYg..TZQGAEhHkz5aziZWbMGQi";

export function createAuthService(
  users: ReturnType<typeof createUserRepository>,
  jwtKey: Buffer,
) {
  return {
    async register(email: string, password: string) {
      const passwordHash = await bcrypt.hash(password, bcryptWorkFactor);
      const user = await users.create(email, passwordHash);
      if (!user) {
        throw new AppError(
          "EMAIL_ALREADY_REGISTERED",
          "An account already uses this email.",
        );
      }
      return user;
    },
    async login(email: string, password: string) {
      const account = await users.findForLogin(email);
      const matches = await bcrypt.compare(
        password,
        account?.passwordHash ?? dummyHash,
      );
      if (!account || !matches) {
        throw new AppError("INVALID_CREDENTIALS", "Invalid email or password.");
      }

      const user = { id: account.id, email: account.email, role: account.role };
      return {
        user,
        accessToken: issueAccessToken(user.id, jwtKey),
        tokenType: "Bearer",
        expiresIn: accessTokenLifetimeSeconds,
      };
    },
  };
}
