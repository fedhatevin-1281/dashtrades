import cors from "cors";
import express from "express";
import { adminRouter } from "./routes/admin.js";
import { depositsRouter } from "./routes/deposits.js";
import { profileRouter } from "./routes/profile.js";
import { tradeRouter } from "./routes/trade.js";
import { withdrawalsRouter } from "./routes/withdrawals.js";
import "./config/supabase.js";

const app = express();
const allowedOrigins = (
  process.env.CORS_ORIGIN ??
  "http://localhost:5173,http://localhost:8443,https://dashtrades.site,https://www.dashtrades.site"
)
  .split(",")
  .map((origin) => origin.trim())
  .filter(Boolean);

app.use(
  cors({
    origin: (origin, callback) => {
      if (!origin || allowedOrigins.includes(origin)) {
        callback(null, true);
      } else {
        callback(new Error("Origin is not allowed by CORS"));
      }
    },
    allowedHeaders: [
      "authorization",
      "content-type",
      "x-admin-portal-key",
      "x-makamescopay-signature",
    ],
    methods: ["GET", "POST", "PATCH", "OPTIONS"],
  }),
);
app.use(
  express.json({
    limit: "64kb",
    verify: (req, _res, buffer) => {
      (req as express.Request).rawBody = Buffer.from(buffer);
    },
  }),
);

app.get("/health", (_req, res) => res.json({ status: "ok" }));
app.get("/api/health", (_req, res) => res.json({ status: "ok" }));
app.use("/api/trade", tradeRouter);
app.use("/api/deposits", depositsRouter);
app.use("/api/admin", adminRouter);
app.use("/api/profile", profileRouter);
app.use("/api/withdrawals", withdrawalsRouter);

app.use(
  (
    error: unknown,
    _req: express.Request,
    res: express.Response,
    _next: express.NextFunction,
  ) => {
    console.error("Unhandled request error:", error);
    res.status(500).json({ error: "Internal server error" });
  },
);

export default app;
