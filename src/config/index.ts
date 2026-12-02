import dotenv from "dotenv";
import type { SignOptions } from "jsonwebtoken";
import path from "path";

dotenv.config({ path: path.join(process.cwd(), ".env") });

type Environment = "development" | "production";
export interface EnvConfig {
  NODE_ENV: Environment;
  PORT: number;
  DATABASE_URL: string;
  JWT_SECRET: string;
  JWT_EXPIRES_IN: string;
}

const requiredEnvVariables = [
  "NODE_ENV",
  "PORT",
  "DATABASE_URL",
  "JWT_SECRET",
  "JWT_EXPIRES_IN",
] as const;

requiredEnvVariables.forEach((key) => {
  if (!process.env[key]) {
    throw new Error(`Missing required env variable ${key}`);
  }
});

/**
 * `jsonwebtoken` types `expiresIn` as a `StringValue` (a template-literal union of
 * duration strings such as "7d" / "1h"), so a plain `string` is not assignable.
 * The value is validated here and cast once, at the boundary.
 */
const parseExpiresIn = (value: string): SignOptions["expiresIn"] => {
  const pattern = /^\d+[smhd]$/;
  if (!pattern.test(value)) {
    throw new Error(
      `Invalid JWT_EXPIRES_IN value "${value}" — expected a duration such as "7d" or "1h"`,
    );
  }
  return value as SignOptions["expiresIn"];
};

export const envVars: EnvConfig = {
  NODE_ENV: process.env.NODE_ENV as Environment,
  PORT: Number(process.env.PORT),
  DATABASE_URL: process.env.DATABASE_URL as string,
  JWT_SECRET: process.env.JWT_SECRET as string,
  JWT_EXPIRES_IN: process.env.JWT_EXPIRES_IN as string,
};

export const jwtExpiresIn = parseExpiresIn(envVars.JWT_EXPIRES_IN);
