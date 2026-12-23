import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import { Router } from "express";
import { z } from "zod";
import { MIN_DEPOSIT_USD, USD_TO_KES_RATE } from "../config/constants.js";
import { supabaseAdmin } from "../config/supabase.js";
import { requireAuth } from "../middleware/auth.js";
import { initiateMpesaPush } from "../services/makamescopay.js";

const pushSchema = z
  .object({
    amount_usd: z
      .number()
      .finite()
      .min(MIN_DEPOSIT_USD)
      .max(1_000_000)
      .refine(
        (amount) => Math.round(amount * 100) === amount * 100,
        "Use at most two decimal places",
      ),
    phone_number: z.string().trim().min(9).max(20),
  })
  .strict();

const callbackSchema = z
  .object({
    reference_code: z.string().trim().min(1).max(64),
    provider_ref: z.string().trim().max(128).optional().nullable(),
    status: z.enum(["success", "completed", "failed", "cancelled"]),
    mpesa_receipt: z.string().trim().max(64).optional().nullable(),
  })
  .strict();

export const depositsRouter = Router();

depositsRouter.post("/mpesa-push", requireAuth, async (req, res) => {
  const parsed = pushSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Invalid deposit request", details: parsed.error.flatten() });
    return;
  }
  const phoneNumber = normalizeKenyanPhone(parsed.data.phone_number);
  if (!phoneNumber) {
    res.status(400).json({ error: "Enter a valid Kenyan mobile number" });
    return;
  }

  const referenceCode = `DT${randomBytes(8).toString("hex").toUpperCase()}`;
  const amountKes = Number((parsed.data.amount_usd * USD_TO_KES_RATE).toFixed(2));
  const { error: insertError } = await supabaseAdmin.from("deposits").insert({
    user_id: req.authUser!.id,
    method: "stk_push",
    provider: "makamescopay",
    amount_usd: parsed.data.amount_usd,
    amount_kes: amountKes,
    exchange_rate: USD_TO_KES_RATE,
    phone_number: phoneNumber,
    reference_code: referenceCode,
    status: "pending",
  });
  if (insertError) {
    console.error("Could not create pending deposit:", insertError.message);
    res.status(500).json({ error: "Could not start the deposit" });
    return;
  }

  try {
    const result = await initiateMpesaPush({
      amountKes,
      phoneNumber,
      referenceCode,
      userId: req.authUser!.id,
    });
    if (result.providerRef) {
      const { error } = await supabaseAdmin
        .from("deposits")
        .update({ provider_ref: result.providerRef })
        .eq("reference_code", referenceCode)
        .eq("status", "pending");
      if (error) {
        console.error("Could not attach payment reference:", error.message);
        res.status(502).json({ error: "The payment prompt was sent but could not be confirmed" });
        return;
      }
    }
    res.status(202).json({
      message: "M-Pesa prompt sent to your phone",
      reference_code: referenceCode,
    });
  } catch (error) {
    const { error: updateError } = await supabaseAdmin
      .from("deposits")
      .update({ status: "failed" })
      .eq("reference_code", referenceCode)
      .eq("status", "pending");
    if (updateError) {
      console.error("Could not mark failed deposit:", updateError.message);
    }
    console.error(
      "M-Pesa prompt initiation failed:",
      error instanceof Error ? error.message : "unknown error",
    );
    res.status(502).json({ error: "Could not send the payment prompt; please retry" });
  }
});

depositsRouter.post("/makamescopay-webhook", async (req, res) => {
  const secret = process.env.MAKAMESCOPAY_WEBHOOK_SECRET;
  const signature = req.header("x-makamescopay-signature");
  if (!secret || !signature || !req.rawBody || !isValidSignature(req.rawBody, signature, secret)) {
    res.status(401).json({ error: "Invalid webhook signature" });
    return;
  }

  const parsed = callbackSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Invalid payment callback" });
    return;
  }
  const successful = parsed.data.status === "success" || parsed.data.status === "completed";
  const { data, error } = await supabaseAdmin.rpc("complete_stk_deposit_atomic", {
    p_reference_code: parsed.data.reference_code,
    p_provider_ref: parsed.data.provider_ref ?? null,
    p_mpesa_receipt: successful ? (parsed.data.mpesa_receipt ?? null) : null,
    p_success: successful,
  });
  if (error) {
    if (error.message.includes("deposit_not_found")) {
      res.status(404).json({ error: "Deposit not found" });
      return;
    }
    console.error("Atomic payment callback failed:", error.message);
    res.status(500).json({ error: "Payment callback could not be processed" });
    return;
  }

  const result = Array.isArray(data) ? data[0] : data;
  res.json({ received: true, status: result?.status, credited: result?.credited });
});

function normalizeKenyanPhone(phone: string): string | null {
  const digits = phone.replace(/[\s()+-]/g, "");
  const normalized = digits.startsWith("0")
    ? `254${digits.slice(1)}`
    : digits.startsWith("254")
      ? digits
      : `254${digits}`;
  return /^254[17]\d{8}$/.test(normalized) ? normalized : null;
}

function isValidSignature(rawBody: Buffer, signature: string, secret: string): boolean {
  const supplied = signature
    .replace(/^sha256=/i, "")
    .trim()
    .toLowerCase();
  if (!/^[0-9a-f]{64}$/.test(supplied)) return false;
  const expected = createHmac("sha256", secret).update(rawBody).digest();
  const provided = Buffer.from(supplied, "hex");
  return timingSafeEqual(expected, provided);
}
