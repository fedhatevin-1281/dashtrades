interface MpesaPushInput {
  amountKes: number;
  phoneNumber: string;
  referenceCode: string;
  userId: string;
}

export interface MpesaPushResult {
  providerRef: string | null;
}

export async function initiateMpesaPush(input: MpesaPushInput): Promise<MpesaPushResult> {
  const baseUrl = process.env.MAKAMESCOPAY_BASE_URL;
  const apiKey = process.env.MAKAMESCOPAY_API_KEY;
  const callbackUrl = process.env.MAKAMESCOPAY_CALLBACK_URL;
  if (!baseUrl || !apiKey || !callbackUrl) {
    throw new Error("M-Pesa payment configuration is incomplete");
  }

  const response = await fetch(new URL("/mpesa/stk-push", baseUrl), {
    method: "POST",
    headers: {
      authorization: `Bearer ${apiKey}`,
      "content-type": "application/json",
    },
    body: JSON.stringify({
      amount: input.amountKes,
      callback_url: callbackUrl,
      external_reference: input.referenceCode,
      phone_number: input.phoneNumber,
      user_reference: input.userId,
    }),
    signal: AbortSignal.timeout(15_000),
  });

  if (!response.ok) {
    throw new Error(`Payment provider returned HTTP ${response.status}`);
  }

  const payload: unknown = await response.json();
  if (!payload || typeof payload !== "object") {
    throw new Error("Payment provider returned an invalid response");
  }

  const data = payload as Record<string, unknown>;
  if (data.success === false || data.status === "failed") {
    throw new Error("Payment provider declined the prompt");
  }
  const providerRef =
    typeof data.checkout_request_id === "string"
      ? data.checkout_request_id
      : typeof data.reference === "string"
        ? data.reference
        : null;
  const accepted =
    data.success === true ||
    (typeof data.status === "string" &&
      ["success", "accepted", "pending", "queued"].includes(data.status.toLowerCase())) ||
    providerRef !== null;
  if (!accepted) {
    throw new Error("Payment provider did not confirm the prompt");
  }
  return { providerRef };
}
