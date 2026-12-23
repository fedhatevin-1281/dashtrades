import { Router } from "express";
import { z } from "zod";
import { supabaseAdmin } from "../config/supabase.js";
import { requireAuth } from "../middleware/auth.js";

const phoneSchema = z
  .object({
    phone: z
      .string()
      .trim()
      .regex(/^254[17]\d{8}$/, "Enter a Kenyan M-Pesa number starting with 2547 or 2541"),
  })
  .strict();

export const profileRouter = Router();

profileRouter.get("/", requireAuth, async (req, res) => {
  const { data, error } = await supabaseAdmin
    .from("profiles")
    .select("id,email,phone,balance_usd")
    .eq("id", req.authUser!.id)
    .maybeSingle();
  if (error) {
    console.error("Could not load profile:", error.message);
    res.status(503).json({ error: "Profile is temporarily unavailable" });
    return;
  }
  res.json(data ?? {});
});

profileRouter.patch("/phone", requireAuth, async (req, res) => {
  const parsed = phoneSchema.safeParse(req.body);
  if (!parsed.success) {
    res
      .status(400)
      .json({ error: "Invalid M-Pesa mobile number", details: parsed.error.flatten() });
    return;
  }
  const { error } = await supabaseAdmin
    .from("profiles")
    .update({ phone: parsed.data.phone })
    .eq("id", req.authUser!.id);
  if (error) {
    console.error("Could not update M-Pesa phone:", error.message);
    res.status(503).json({ error: "Mobile number could not be updated" });
    return;
  }
  res.json({ phone: parsed.data.phone });
});
