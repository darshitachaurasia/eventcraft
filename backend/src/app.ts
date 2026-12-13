import express from "express";
import type { PrismaClient } from "../prisma/generated/client.ts";
import { createAuthController } from "./controllers/auth.ts";
import { createBookingController } from "./controllers/bookings.ts";
import { createEventController } from "./controllers/events.ts";
import { createAuthentication } from "./middleware/authentication.ts";
import { createCorsMiddleware } from "./middleware/cors.ts";
import { errorHandler } from "./middleware/error-handler.ts";
import { createBookingRepository } from "./repositories/bookings.ts";
import { createEventRepository } from "./repositories/events.ts";
import { createUserRepository } from "./repositories/users.ts";
import { createAuthRouter } from "./routes/auth.ts";
import { createBookingRouter } from "./routes/bookings.ts";
import { createEventRouter } from "./routes/events.ts";
import { healthRouter } from "./routes/health.ts";
import { createAuthService } from "./services/auth.ts";
import { createBookingService } from "./services/bookings.ts";
import { createEventService } from "./services/events.ts";

interface AppDependencies {
  prisma: PrismaClient;
  jwtKey: Buffer;
  now?: () => Date;
  corsOrigins?: readonly string[];
}

export function createApp(dependencies?: AppDependencies) {
  const app = express();
  app.disable("x-powered-by");
  app.use(createCorsMiddleware(dependencies?.corsOrigins));
  app.use("/api", healthRouter);
  if (dependencies) {
    const users = createUserRepository(dependencies.prisma);
    app.use(
      "/api/auth",
      createAuthRouter(
        createAuthController(createAuthService(users, dependencies.jwtKey)),
      ),
    );
    const eventRepository = createEventRepository(dependencies.prisma);
    const events = createEventService(eventRepository, dependencies.now);
    const bookings = createBookingController(
      createBookingService(
        createBookingRepository(dependencies.prisma),
        eventRepository,
        dependencies.now,
      ),
    );
    const authenticate = createAuthentication(users, dependencies.jwtKey);
    app.use(
      "/api/events",
      createEventRouter(
        createEventController(events),
        authenticate,
        bookings.book,
      ),
    );
    app.use("/api/bookings", createBookingRouter(bookings, authenticate));
  }
  app.use(errorHandler);
  return app;
}
