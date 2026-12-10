import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../prisma/generated/client.ts";
import { createApp } from "./app.ts";
import { readEnv } from "./config/env.ts";

const { HOST, PORT, DATABASE_URL, JWT_SECRET } = readEnv(process.env);
const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString: DATABASE_URL }),
});

createApp({ prisma, jwtKey: JWT_SECRET }).listen(PORT, HOST, () => {
  console.info(`EventCraft API listening on ${HOST}:${PORT}`);
});
