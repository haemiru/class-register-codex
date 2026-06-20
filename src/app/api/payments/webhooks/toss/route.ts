import { PaymentEventResult } from "@prisma/client";
import { failure, ok } from "@/lib/api";
import { db } from "@/lib/db";
import { AppError } from "@/lib/errors";
import { stableHash } from "@/lib/security";
import { reconcilePayment } from "@/server/payment/payment-service";

export async function POST(request: Request) {
  let eventId: string | undefined;
  try {
    const raw = await request.text();
    const payload = JSON.parse(raw) as Record<string, unknown>;
    const data = (payload.data ?? {}) as Record<string, unknown>;
    const paymentKey = String(payload.paymentKey ?? data.paymentKey ?? "");
    const orderId = String(payload.orderId ?? data.orderId ?? "");
    if (!paymentKey || !orderId) throw new AppError("INVALID_WEBHOOK", "필수 결제 정보가 없습니다.", 400);

    eventId = String(payload.eventId ?? stableHash(payload));
    const payment = await db.payment.findUnique({ where: { orderId } });
    if (!payment) throw new AppError("PAYMENT_NOT_FOUND", "결제 주문을 찾을 수 없습니다.", 404);
    const existing = await db.paymentEvent.findUnique({
      where: { provider_providerEventId: { provider: "TOSS", providerEventId: eventId } },
    });
    if (existing?.result === "PROCESSED") return ok({ accepted: true, duplicate: true });

    await db.paymentEvent.upsert({
      where: { provider_providerEventId: { provider: "TOSS", providerEventId: eventId } },
      update: {},
      create: {
        paymentId: payment.id,
        provider: "TOSS",
        providerEventId: eventId,
        type: String(payload.eventType ?? payload.status ?? "PAYMENT_STATUS_CHANGED"),
        payloadHash: stableHash(payload),
        result: "IGNORED",
      },
    });

    await reconcilePayment(paymentKey);
    await db.paymentEvent.update({
      where: { provider_providerEventId: { provider: "TOSS", providerEventId: eventId } },
      data: { result: "PROCESSED", processedAt: new Date() },
    });
    return ok({ accepted: true });
  } catch (error) {
    if (eventId) {
      await db.paymentEvent.updateMany({
        where: { provider: "TOSS", providerEventId: eventId },
        data: { result: PaymentEventResult.FAILED, processedAt: new Date() },
      });
    }
    return failure(error);
  }
}
