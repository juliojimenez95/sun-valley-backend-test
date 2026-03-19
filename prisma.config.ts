import { defineConfig } from "@prisma/config";
import dotenv from "dotenv";

// Cargamos explícitamente el .env
dotenv.config();

export default defineConfig({
  schema: "prisma/schema.prisma",
  // CORRECCIÓN: La semilla debe estar dentro de 'migrations'
  migrations: {
    seed: "ts-node ./src/database/seed.ts",
  },
  datasource: {
    url: process.env.DATABASE_URL,
  },
});