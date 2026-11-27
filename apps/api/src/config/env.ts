import path from "node:path";
import { fileURLToPath } from "node:url";
import dotenv from "dotenv";
import { z } from "zod";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
// Load .env outside test runners so local dev/prod read root .env without leaking Atlas/cloud secrets into Vitest
if (!process.env.VITEST && process.env.NODE_ENV !== "test") {
  dotenv.config();
  dotenv.config({ path: path.resolve(__dirname, "../../../../.env") });
  dotenv.config({ path: path.resolve(__dirname, "../../../.env") });
}

const EnvSchema = z.object({
  NODE_ENV: z
    .enum(["development", "test", "production"])
    .default("development"),
  PORT: z.coerce.number().int().positive().default(4000),
  HOST: z.string().default("0.0.0.0"),
  CORS_ORIGIN: z.string().default("http://localhost:5173"),
  MONGODB_URI: z
    .string()
    .min(1)
    .default("mongodb://localhost:27017/mechatronics"),
  MONGODB_DB_NAME: z.string().min(1).default("mechatronics"),
  JWT_SECRET: z
    .string()
    .min(16)
    .default("dev-only-mechatronics-jwt-secret-change-in-prod"),
  APP_PASSWORD_HASH: z.string().optional().default(""),
  APP_PASSWORD: z.string().optional().default("dev-mechatronics-pass"),
  COOKIE_SAME_SITE: z.enum(["lax", "strict", "none"]).default("lax"),
  AI_PROVIDER: z.enum(["local", "cloud", "deterministic"]).default("local"),
  LM_STUDIO_URL: z.string().default("http://localhost:1234/v1"),
  LM_STUDIO_MODEL: z.string().default("nvidia/nemotron-3-nano-4b"),
  CLOUD_AI_BASE_URL: z.string().default("https://openrouter.ai/api/v1"),
  CLOUD_AI_API_KEY: z.string().optional().default(""),
  CLOUD_AI_MODEL: z.string().optional().default(""),
  MEDIA_STORAGE: z.enum(["local", "r2"]).default("local"),
  MEDIA_STORAGE_DIR: z.string().default("./uploads"),
  R2_ENDPOINT: z.string().optional().default(""),
  R2_BUCKET: z.string().optional().default(""),
  R2_ACCESS_KEY_ID: z.string().optional().default(""),
  R2_SECRET_ACCESS_KEY: z.string().optional().default(""),
  R2_KEY_PREFIX: z.string().optional().default("uploads"),
});

export type AppEnv = z.infer<typeof EnvSchema>;

export function loadEnv(
  overrides: Partial<Record<string, string | undefined>> = {}
): AppEnv {
  const merged = { ...process.env, ...overrides };
  const parsed = EnvSchema.parse(merged);

  if (parsed.NODE_ENV === "production") {
    if (!parsed.APP_PASSWORD_HASH) {
      throw new Error(
        "APP_PASSWORD_HASH must be set in production (run pnpm hash-password)."
      );
    }
    if (parsed.JWT_SECRET.includes("dev-only") || parsed.JWT_SECRET.length < 32) {
      throw new Error(
        "JWT_SECRET must be a strong >=32 char random secret in production."
      );
    }
  }

  return parsed;
}
