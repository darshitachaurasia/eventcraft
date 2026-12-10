import express from "express";
import type { PrismaClient } from "../prisma/generated/client.ts";
import { createAuthController } from "./controllers/auth.ts";
import { errorHandler } from "./middleware/error-handler.ts";
import { createUserRepository } from "./repositories/users.ts";
import { createAuthRouter } from "./routes/auth.ts";
import { healthRouter } from "./routes/health.ts";
import { createAuthService } from "./services/auth.ts";

interface AppDependencies {
  prisma: PrismaClient;
  jwtKey: Buffer;
}

export function createApp(dependencies?: AppDependencies) {
  const app = express();
  app.disable("x-powered-by");
  app.use("/api", healthRouter);
  if (dependencies) {
    const users = createUserRepository(dependencies.prisma);
    app.use(
      "/api/auth",
      createAuthRouter(
        createAuthController(createAuthService(users, dependencies.jwtKey)),
      ),
    );
  }
  app.use(errorHandler);
  return app;
}
