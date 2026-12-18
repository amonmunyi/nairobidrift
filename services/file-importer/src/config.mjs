export const PORT = Number(process.env.PORT || 10000);
export const PROJECT_ID = process.env.FIREBASE_PROJECT_ID || "nairobidrift-cdae2";
export const MAX_FILE_BYTES = 24 * 1024 * 1024;
export const MAX_IMPORTS_PER_HOUR = 5;
export const RATE_WINDOW_MS = 60 * 60 * 1000;
export const allowedOrigins = new Set(
  (process.env.ALLOWED_ORIGINS || "https://nairobidrift.onrender.com,https://nairobidrift.com,https://www.nairobidrift.com,https://nairobidrift-preview.onrender.com,http://localhost:5173")
    .split(",").map((origin) => origin.trim()).filter(Boolean)
);
