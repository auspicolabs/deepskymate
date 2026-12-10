import { createHmac, timingSafeEqual } from "node:crypto";
import { grantProLifetime, recordWebhookEvent } from "@/lib/billing/grant";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function verifyRazorpaySignature(rawBody: string, signature: string | null, secret: string): boolean {
  if (!signature) return false;
  const expected = createHmac("sha256", secret).update(rawBody).digest("hex");
  try {
    const a = Buffer.from(expected);
    const b = Buffer.from(signature);
    return a.length === b.length && timingSafeEqual(a, b);
  } catch {
    return false;
  }
}

export async function POST(request: Request): Promise<Response> {
  const secret = process.env.RAZORPAY_WEBHOOK_SECRET?.trim();
  if (!secret) {
    return Response.json({ error: "Razorpay webhook is not configured." }, { status: 503 });
  }

  const rawBody = await request.text();
  const signature = request.headers.get("x-razorpay-signature");
  if (!verifyRazorpaySignature(rawBody, signature, secret)) {
    return Response.json({ error: "Invalid signature." }, { status: 400 });
  }

  let payload: {
    event?: string;
    payload?: {
      payment?: {
        entity?: {
          id?: string;
          amount?: number;
          currency?: string;
          order_id?: string;
          notes?: Record<string, string>;
          email?: string;
        };
      };
    };
  };
  try {
    payload = JSON.parse(rawBody) as typeof payload;
  } catch {
    return Response.json({ error: "Invalid JSON." }, { status: 400 });
  }

  const eventType = payload.event ?? "unknown";
  const payment = payload.payload?.payment?.entity;
  const eventId = payment?.id ? `${eventType}:${payment.id}` : `${eventType}:${Buffer.from(rawBody).toString("base64url").slice(0, 48)}`;

  const recorded = await recordWebhookEvent({
    provider: "razorpay",
    eventId,
    eventType,
    payload,
  });
  if (recorded === "duplicate") return Response.json({ ok: true, duplicate: true });
  if (recorded === "error") return Response.json({ error: "Could not record webhook." }, { status: 500 });

  if (eventType === "payment.captured" || eventType === "order.paid") {
    const userId = payment?.notes?.user_id;
    if (!userId || !payment?.id) {
      return Response.json({ error: "Missing user or payment id." }, { status: 400 });
    }
    const planKey = payment?.notes?.plan_key || "pro";
    const grant = await grantProLifetime({
      userId,
      provider: "razorpay",
      planKey,
      externalPaymentId: payment.id,
      amountCents: payment.amount ?? 0,
      currency: (payment.currency ?? "INR").toUpperCase(),
      promoCode: payment.notes?.promo_code || null,
      promoCodeId: payment.notes?.promo_code_id || null,
      raw: { orderId: payment.order_id, eventType, plan_key: planKey },
    });
    if (grant.error) return Response.json({ error: grant.error }, { status: 500 });
  }

  return Response.json({ ok: true });
}
