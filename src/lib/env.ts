import { z } from "zod";

const serverSchema = z.object({
  DATABASE_URL: z.string().min(1),
  AUTH_SECRET: z.string().min(32),
  PAYMENT_PROVIDER: z.enum(["mock", "toss"]).default("mock"),
  TOSS_SECRET_KEY: z.string().optional(),
  APP_BASE_URL: z.string().url().default("http://localhost:3000"),
  CRON_SECRET: z.string().min(16),
  PII_HASH_PEPPER: z.string().min(16),
  HOLD_MINUTES: z.coerce.number().int().min(3).max(30).default(10),
});

let parsed: z.infer<typeof serverSchema> | undefined;

export function env() {
  if (!parsed) parsed = serverSchema.parse(process.env);
  return parsed;
}
