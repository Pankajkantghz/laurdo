import dotenv from "dotenv";
dotenv.config();
const requireEnv = ["DATABASE_URL", "JWT_SECRET"] as const;

for (const key of requireEnv) {
  if (!process.env[key]) {
    throw new Error(`Missing required environment variable: ${key}`);
  }
}

if (process.env.NODE_ENV === "production" && Buffer.byteLength(process.env.JWT_SECRET!, "utf8") < 32) {
  throw new Error("JWT_SECRET must contain at least 32 bytes in production");
}
if (process.env.NODE_ENV === "production" && !process.env.CORS_ORIGINS) {
  throw new Error("CORS_ORIGINS must be configured in production");
}

export const config = {
  port: Number(process.env.PORT ?? 3000),
  databaseUrl: process.env.DATABASE_URL as string,
  jwtSecret: process.env.JWT_SECRET as string,
  jwtExpiresIn: process.env.JWT_EXPIRES_IN ?? "7d",
  apiPrefix: "/api",
  corsOrigins: (
    process.env.CORS_ORIGINS ?? "http://localhost:5173,http://127.0.0.1:5173"
  )
    .split(",")
    .map((origin) => origin.trim())
    .filter(Boolean),
};
