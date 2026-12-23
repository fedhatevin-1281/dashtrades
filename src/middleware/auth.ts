import type { NextFunction, Request, Response } from "express";
import { supabaseAdmin, supabaseAuth } from "../config/supabase.js";

export interface AuthenticatedUser {
  id: string;
  email?: string;
}

declare global {
  namespace Express {
    interface Request {
      authUser?: AuthenticatedUser;
      rawBody?: Buffer;
    }
  }
}

export async function requireAuth(req: Request, res: Response, next: NextFunction) {
  const authorization = req.header("authorization");
  const match = authorization?.match(/^Bearer\s+(.+)$/i);
  if (!match) {
    res.status(401).json({ error: "Authentication required" });
    return;
  }

  const { data, error } = await supabaseAuth.auth.getUser(match[1]);
  if (error || !data.user) {
    res.status(401).json({ error: "Invalid or expired access token" });
    return;
  }

  req.authUser = { id: data.user.id, email: data.user.email };
  next();
}

export async function optionalAuth(req: Request, res: Response, next: NextFunction) {
  const authorization = req.header("authorization");
  if (!authorization) {
    next();
    return;
  }

  const match = authorization.match(/^Bearer\s+(.+)$/i);
  if (!match) {
    res.status(401).json({ error: "Invalid authorization header" });
    return;
  }

  const { data, error } = await supabaseAuth.auth.getUser(match[1]);
  if (error || !data.user) {
    res.status(401).json({ error: "Invalid or expired access token" });
    return;
  }

  req.authUser = { id: data.user.id, email: data.user.email };
  next();
}

export async function requireAdmin(req: Request, res: Response, next: NextFunction) {
  const secret = process.env.ADMIN_PORTAL_SECRET_KEY;
  if (!secret || req.header("x-admin-portal-key") !== secret) {
    res.status(404).json({ error: "Not found" });
    return;
  }

  if (!req.authUser) {
    res.status(401).json({ error: "Authentication required" });
    return;
  }

  const { data, error } = await supabaseAdmin
    .from("profiles")
    .select("role")
    .eq("id", req.authUser.id)
    .maybeSingle();

  if (error) {
    console.error("Could not verify admin role:", error.message);
    res.status(503).json({ error: "Admin authorization is temporarily unavailable" });
    return;
  }
  if (data?.role !== "admin") {
    res.status(403).json({ error: "Admin access required" });
    return;
  }

  next();
}
