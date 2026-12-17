import cors from "cors";
import express from "express";
import helmet from "helmet";
import { env } from "./config.js";
import { pool } from "./db.js";

export const app = express();

app.disable("x-powered-by");
app.use(helmet());
app.use(cors({ origin: env.CORS_ORIGIN.split(",").map((value) => value.trim()) }));
app.use(express.json({ limit: "1mb" }));

app.get("/health", (_request, response) => {
  response.status(200).json({
    status: "ok",
    service: "nairobidrift-api",
    timestamp: new Date().toISOString(),
  });
});

app.get("/ready", async (_request, response) => {
  try {
    await pool.query("SELECT 1");
    response.status(200).json({ status: "ready", database: "connected" });
  } catch {
    response.status(503).json({ status: "not_ready", database: "unavailable" });
  }
});

app.use((_request, response) => {
  response.status(404).json({ error: { code: "NOT_FOUND", message: "Route not found" } });
});
