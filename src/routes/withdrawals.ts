import { Router } from "express";
import { z } from "zod";
import { supabaseAdmin } from "../config/supabase.js";
import { requireAuth } from "../middleware/auth.js";

const withdrawalSchema = z
  .object({
    amount_usd: z
      .number()
      .finite()
      .positive()
      .max(1_000_000)
      .refine(
        (amount) => Math.round(amount * 100) === amount * 100,
        "Use at most two decimal places",
      ),
  })
  .strict();

export const withdrawalsRouter = Router();

withdrawalsRouter.post("/", requireAuth, async (req, res) => {
  const parsed = withdrawalSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Invalid withdrawal amount", details: parsed.error.flatten() });
    return;
  }

  const { data, error } = await supabaseAdmin.rpc("request_withdrawal_atomic", {
    p_user_id: req.authUser!.id,
    p_amount_usd: parsed.data.amount_usd,
  });
  if (error) {
    if (error.message.includes("real_trade_required")) {
      res.status(409).json({ error: "Complete a real-money trade before requesting a withdrawal" });
      return;
    }
    if (error.message.includes("insufficient_balance")) {
      res.status(409).json({ error: "Withdrawal amount exceeds your real account balance" });
      return;
    }
    if (error.message.includes("phone_missing")) {
      res.status(409).json({ error: "Save a valid M-Pesa number before requesting a withdrawal" });
      return;
    }
    if (error.message.includes("invalid_withdrawal_amount")) {
      res.status(400).json({ error: "Enter a valid withdrawal amount" });
      return;
    }
    console.error("Withdrawal request failed:", error.message);
    res.status(503).json({ error: "Withdrawal request could not be submitted" });
    return;
  }

  const result = Array.isArray(data) ? data[0] : data;
  if (!result) {
    console.error("Withdrawal request returned no result");
    res.status(500).json({ error: "Withdrawal request could not be submitted" });
    return;
  }
  res.status(201).json({
    request_id: result.request_id,
    amount_usd: result.amount_usd,
    amount_kes: result.amount_kes,
    balance_usd: result.balance_usd,
    status: "pending",
  });
});
