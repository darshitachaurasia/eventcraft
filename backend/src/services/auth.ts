import bcrypt from "bcrypt";
import { AppError } from "../errors/app-error.ts";
import type { createUserRepository } from "../repositories/users.ts";

const bcryptWorkFactor = 12;

export function createAuthService(
  users: ReturnType<typeof createUserRepository>,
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
  };
}
