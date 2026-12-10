import express from "express";
import type { PrismaClient } from "../prisma/generated/client.ts";
import { createAuthController } from "./controllers/auth.ts";
import { createEventController } from "./controllers/events.ts";
import { createAuthentication } from "./middleware/authentication.ts";
import { errorHandler } from "./middleware/error-handler.ts";
import { createEventRepository } from "./repositories/events.ts";
import { createUserRepository } from "./repositories/users.ts";
import { createAuthRouter } from "./routes/auth.ts";
import { createEventRouter } from "./routes/events.ts";
import { healthRouter } from "./routes/health.ts";
import { createAuthService } from "./services/auth.ts";
import { createEventService } from "./services/events.ts";

interface AppDependencies {
  prisma: PrismaClient;
  jwtKey: Buffer;
  now?: () => Date;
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
    const events = createEventService(
      createEventRepository(dependencies.prisma),
      dependencies.now,
    );
    app.use(
      "/api/events",
      createEventRouter(
        createEventController(events),
        createAuthentication(users, dependencies.jwtKey),
      ),
    );
  }
  app.use(errorHandler);
  return app;
}
