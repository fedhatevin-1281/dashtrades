import { randomUUID } from "node:crypto";
import { Router } from "express";
import { z } from "zod";
import { CONTRACT_TYPES, SUPPORTED_VOLATILITIES } from "../config/constants.js";
import { supabaseAdmin } from "../config/supabase.js";
import * as engine25 from "../engines/engine25.js";
import * as engine70 from "../engines/engine70.js";
import type { ContractType } from "../engines/types.js";
import { optionalAuth, requireAuth } from "../middleware/auth.js";

const tradeSchema = z
  .object({
    volatility: z.enum(SUPPORTED_VOLATILITIES),
    contract_type: z.enum(CONTRACT_TYPES),
    prediction: z.string().trim().min(1).max(32),
    stake_usd: z.number().finite().positive().max(1_000_000),
  })
  .strict()
  .superRefine((trade, context) => {
    const valid =
      (trade.contract_type === "even_odd" && ["even", "odd"].includes(trade.prediction)) ||
      (trade.contract_type === "over_under" && ["over", "under"].includes(trade.prediction)) ||
      (trade.contract_type === "match_differ" && /^(match|differ):[0-9]$/.test(trade.prediction));
    if (!valid) {
      context.addIssue({
        code: "custom",
        message: "Prediction is invalid for the selected contract type",
        path: ["prediction"],
      });
    }
    if (Math.round(trade.stake_usd * 100) !== trade.stake_usd * 100) {
      context.addIssue({
        code: "custom",
        message: "Stake must be specified to at most two decimal places",
        path: ["stake_usd"],
      });
    }
  });

export const tradeRouter = Router();

const feedSchema = z.object({
  count: z.coerce.number().int().min(1).max(120).default(120),
});

tradeRouter.get("/feed", optionalAuth, async (req, res) => {
  const parsed = feedSchema.safeParse(req.query);
  if (!parsed.success) {
    res.status(400).json({ error: "Invalid engine feed request" });
    return;
  }

  let engineTier = "standard";
  if (req.authUser) {
    const profileResult = await supabaseAdmin
      .from("profiles")
      .select("engine_tier")
      .eq("id", req.authUser.id)
      .maybeSingle();
    if (profileResult.error) {
      console.error("Could not read chart engine access:", profileResult.error.message);
      res.status(503).json({ error: "Engine feed is temporarily unavailable" });
      return;
    }
    engineTier = profileResult.data?.engine_tier === "premium" ? "premium" : "standard";
  }

  const engine = engineTier === "premium" ? engine70 : engine25;
  const ticks = Array.from(
    { length: parsed.data.count },
    () => engine.runTrade("even_odd", "even").resultDigit,
  );
  res.json({ engine_tier: engineTier, ticks });
});

tradeRouter.post("/execute", requireAuth, async (req, res) => {
  const parsed = tradeSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Invalid trade", details: parsed.error.flatten() });
    return;
  }
  const userId = req.authUser!.id;

  const profileResult = await supabaseAdmin
    .from("profiles")
    .select("engine_tier")
    .eq("id", userId)
    .maybeSingle();
  if (profileResult.error) {
    console.error("Could not read trade engine access:", profileResult.error.message);
    res.status(503).json({ error: "Trading is temporarily unavailable" });
    return;
  }

  // Only an exact database value of "premium" opts into engine70.
  const engineTier = profileResult.data?.engine_tier === "premium" ? "premium" : "standard";
  const contractType = parsed.data.contract_type as ContractType;
  const engine = engineTier === "premium" ? engine70 : engine25;
  const decision = engine.runTrade(contractType, parsed.data.prediction);
  const { data, error } = await supabaseAdmin.rpc("execute_trade_atomic", {
    p_user_id: userId,
    p_trade_id: randomUUID(),
    p_engine_tier: engineTier,
    p_volatility: parsed.data.volatility,
    p_contract_type: parsed.data.contract_type,
    p_prediction: parsed.data.prediction,
    p_stake_usd: parsed.data.stake_usd,
    p_is_win: decision.isWin,
    p_result_digit: decision.resultDigit,
  });

  if (error) {
    if (error.message.includes("insufficient_balance")) {
      res.status(409).json({ error: "Insufficient balance" });
      return;
    }
    if (error.message.includes("engine_tier_changed")) {
      res.status(409).json({ error: "Engine access changed; please retry the trade" });
      return;
    }
    console.error("Atomic trade execution failed:", error.message);
    res.status(500).json({ error: "Trade could not be completed" });
    return;
  }

  const result = Array.isArray(data) ? data[0] : data;
  if (!result) {
    console.error("Atomic trade execution returned no result");
    res.status(500).json({ error: "Trade could not be completed" });
    return;
  }

  res.json({
    trade_id: result.trade_id,
    outcome: result.outcome,
    result_digit: result.result_digit,
    payout_usd: result.payout_usd,
    profit_usd: result.profit_usd,
    balance_usd: result.balance_usd,
  });
});
