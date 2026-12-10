import { z } from "zod";

const envSchema = z.object({
  HOST: z.string().trim().min(1).default("127.0.0.1"),
  PORT: z.coerce.number().int().min(1).max(65535).default(3000),
  DATABASE_URL: z.url({ protocol: /^postgres(?:ql)?$/ }),
  JWT_SECRET: z
    .string()
    .regex(/^[\da-f]{64}$/i)
    .transform((hex) => Buffer.from(hex, "hex")),
});

export function readEnv(env: NodeJS.ProcessEnv) {
  const result = envSchema.safeParse(env);
  if (!result.success) {
    const fields = result.error.issues.map((issue) => issue.path.join("."));
    throw new Error(
      `Invalid backend environment settings: ${fields.join(", ")}`,
    );
  }
  return result.data;
}
