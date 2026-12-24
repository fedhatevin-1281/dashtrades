import { randomBytes } from "node:crypto";
import { Router } from "express";
import { z } from "zod";
import { MIN_DEPOSIT_USD, USD_TO_KES_RATE } from "../config/constants.js";
import { supabaseAdmin } from "../config/supabase.js";
import { requireAdmin, requireAuth } from "../middleware/auth.js";

const manualDepositSchema = z
  .object({
    user_id: z.string().uuid(),
    amount_usd: z
      .number()
      .finite()
      .min(MIN_DEPOSIT_USD)
      .max(1_000_000)
      .refine(
        (amount) => Math.round(amount * 100) === amount * 100,
        "Use at most two decimal places",
      ),
  })
  .strict();
const engineSchema = z
  .object({
    engine_tier: z.enum(["standard", "premium"]),
  })
  .strict();
const withdrawalReviewSchema = z
  .object({
    action: z.enum(["paid", "rejected"]),
  })
  .strict();

interface AdminUser {
  id: string;
  email: string | null;
  balance_usd: number;
  total_deposited_usd: number;
  engine_tier: string | null;
  engine_granted_by: string | null;
  engine_granted_at: string | null;
}

export const adminRouter = Router();
adminRouter.use(requireAuth, requireAdmin);

adminRouter.post("/deposits/manual", async (req, res) => {
  const parsed = manualDepositSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Invalid manual deposit", details: parsed.error.flatten() });
    return;
  }
  const { data, error } = await supabaseAdmin.rpc("admin_manual_deposit_atomic", {
    p_admin_id: req.authUser!.id,
    p_user_id: parsed.data.user_id,
    p_amount_usd: parsed.data.amount_usd,
    p_reference_code: `ADM${randomBytes(8).toString("hex").toUpperCase()}`,
  });
  if (error) {
    if (error.message.includes("profile_not_found")) {
      res.status(404).json({ error: "User not found" });
      return;
    }
    console.error("Manual deposit failed:", error.message);
    res.status(500).json({ error: "Manual deposit could not be recorded" });
    return;
  }
  const result = Array.isArray(data) ? data[0] : data;
  res.status(201).json({
    deposit_id: result.deposit_id,
    amount_usd: result.amount_usd,
    amount_kes: result.amount_kes,
    balance_usd: result.balance_usd,
  });
});

adminRouter.get("/withdrawals", async (_req, res) => {
  const { data, error } = await supabaseAdmin.rpc("admin_list_withdrawal_requests", {
    p_limit: 200,
  });
  if (error) {
    console.error("Admin withdrawal requests query failed:", error.message);
    res.status(500).json({ error: "Withdrawal requests could not be loaded" });
    return;
  }
  res.json({ requests: data ?? [] });
});

adminRouter.patch("/withdrawals/:requestId", async (req, res) => {
  const requestId = z.string().uuid().safeParse(String(req.params.requestId));
  const body = withdrawalReviewSchema.safeParse(req.body);
  if (!requestId.success || !body.success) {
    res.status(400).json({ error: "Invalid withdrawal request or action" });
    return;
  }

  const { data, error } = await supabaseAdmin.rpc("admin_review_withdrawal_request", {
    p_admin_id: req.authUser!.id,
    p_request_id: requestId.data,
    p_action: body.data.action,
  });
  if (error) {
    if (error.message.includes("withdrawal_request_not_found")) {
      res.status(404).json({ error: "Withdrawal request not found" });
      return;
    }
    if (error.message.includes("withdrawal_request_already_processed")) {
      res.status(409).json({ error: "Withdrawal request was already processed" });
      return;
    }
    console.error("Admin withdrawal request review failed:", error.message);
    res.status(500).json({ error: "Withdrawal request could not be updated" });
    return;
  }
  const result = Array.isArray(data) ? data[0] : data;
  res.json(result);
});

adminRouter.get("/analytics", async (_req, res) => {
  const { data, error } = await supabaseAdmin.rpc("admin_get_analytics");
  if (error) {
    console.error("Admin analytics query failed:", error.message);
    res.status(500).json({ error: "Analytics could not be loaded" });
    return;
  }
  const totals = Array.isArray(data) ? data[0] : data;
  if (!totals) {
    res.status(500).json({ error: "Analytics could not be loaded" });
    return;
  }
  res.json({
    total_deposits: {
      usd: totals.total_deposits_usd,
      kes: totals.total_deposits_kes,
    },
    manual_deposits_total: {
      usd: totals.manual_deposits_total_usd,
      kes: totals.manual_deposits_total_kes,
    },
    automatic_stk_deposits_total: {
      usd: totals.automatic_stk_deposits_total_usd,
      kes: totals.automatic_stk_deposits_total_kes,
    },
    exchange_rate: USD_TO_KES_RATE,
  });
});

adminRouter.get("/users", async (req, res) => {
  const query = z.string().trim().max(120).optional().safeParse(req.query.q);
  if (!query.success) {
    res.status(400).json({ error: "Search query must be 120 characters or fewer" });
    return;
  }
  const { data, error } = await supabaseAdmin.rpc("admin_list_users", {
    p_search: query.data || null,
  });
  if (error) {
    console.error("Admin user list query failed:", error.message);
    res.status(500).json({ error: "Users could not be loaded" });
    return;
  }
  res.json({
    users: (data ?? []).map((user: AdminUser) => ({
      ...user,
      engine_tier: user.engine_tier === "premium" ? "premium" : "standard",
    })),
  });
});

adminRouter.patch("/users/:userId/engine", async (req, res) => {
  const userId = z.string().uuid().safeParse(String(req.params.userId));
  const body = engineSchema.safeParse(req.body);
  if (!userId.success || !body.success) {
    res.status(400).json({ error: "Invalid user ID or engine tier" });
    return;
  }
  const { data, error } = await supabaseAdmin.rpc("admin_set_engine_tier", {
    p_admin_id: req.authUser!.id,
    p_target_user_id: userId.data,
    p_new_tier: body.data.engine_tier,
  });
  if (error) {
    if (error.message.includes("profile_not_found")) {
      res.status(404).json({ error: "User not found" });
      return;
    }
    console.error("Engine access update failed:", error.message);
    res.status(500).json({ error: "Engine access could not be updated" });
    return;
  }
  const result = Array.isArray(data) ? data[0] : data;
  res.json(result);
});
