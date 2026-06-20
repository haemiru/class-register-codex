import { db } from "@/lib/db";
import { AppError } from "@/lib/errors";
import { paymentConfirmSchema } from "@/lib/validation";
import { paymentGateway } from "./gateway";
import type { ConfirmedPayment } from "./payment-gateway";

export async function confirmPayment(raw: unknown, idempotencyKey: string) {
  const input = paymentConfirmSchema.parse(raw);
  const payment = await db.payment.findUnique({
    where: { orderId: input.orderId },
    include: { registration: { include: { lecture: true } } },
  });
  if (!payment) throw new AppError("PAYMENT_NOT_FOUND", "결제 주문을 찾을 수 없습니다.", 404);
  if (payment.amount !== input.amount || payment.registration.priceSnapshot !== input.amount) {
    throw new AppError("PAYMENT_AMOUNT_MISMATCH", "결제 금액이 일치하지 않습니다.", 409);
  }
  if (payment.status === "APPROVED" && payment.registration.status === "CONFIRMED") {
    return confirmationResult(payment.registration.id);
  }
  if (payment.status !== "INITIATED") {
    throw new AppError("PAYMENT_STATE_CONFLICT", "처리할 수 없는 결제 상태입니다.", 409);
  }

  const approved = await paymentGateway(payment.provider).confirm({ ...input, idempotencyKey });
  if (approved.orderId !== payment.orderId || approved.amount !== payment.amount) {
    throw new AppError("PAYMENT_VERIFICATION_FAILED", "결제 검증 결과가 일치하지 않습니다.", 409);
  }

  await applyApprovedPayment(payment.id, approved);
  return confirmationResult(payment.registration.id);
}

export async function reconcilePayment(paymentKey: string) {
  const approved = await paymentGateway("TOSS").get(paymentKey);
  const payment = await db.payment.findUnique({ where: { orderId: approved.orderId } });
  if (!payment) throw new AppError("PAYMENT_NOT_FOUND", "결제 주문을 찾을 수 없습니다.", 404);
  if (approved.amount !== payment.amount) {
    throw new AppError("PAYMENT_VERIFICATION_FAILED", "결제 검증 결과가 일치하지 않습니다.", 409);
  }
  await applyApprovedPayment(payment.id, approved);
  return confirmationResult(payment.registrationId);
}

async function applyApprovedPayment(paymentId: string, approved: ConfirmedPayment) {
  const outcome = await db.$transaction(async (tx) => {
    const current = await tx.payment.findUniqueOrThrow({
      where: { id: paymentId },
      include: { registration: true },
    });
    if (current.status === "APPROVED" && current.registration.status === "CONFIRMED") {
      return "CONFIRMED" as const;
    }
    if (current.status !== "INITIATED") {
      throw new AppError("PAYMENT_STATE_CONFLICT", "결제 상태가 이미 변경되었습니다.", 409);
    }

    const holdValid =
      current.registration.status === "PENDING_PAYMENT" &&
      current.registration.holdExpiresAt.getTime() >= Date.now();

    if (!holdValid) {
      await tx.payment.update({
        where: { id: current.id },
        data: {
          status: "REVIEW_REQUIRED",
          providerPaymentKey: approved.paymentKey,
          approvedAt: approved.approvedAt,
          method: approved.method,
          providerPayload: approved.raw,
        },
      });
      if (current.registration.status === "PENDING_PAYMENT") {
        await tx.registration.update({
          where: { id: current.registration.id },
          data: { status: "REVIEW_REQUIRED" },
        });
        await tx.lecture.update({
          where: { id: current.registration.lectureId },
          data: { occupiedCount: { decrement: 1 }, version: { increment: 1 } },
        });
      }
      return "REVIEW_REQUIRED" as const;
    }

    await tx.payment.update({
      where: { id: current.id },
      data: {
        status: "APPROVED",
        providerPaymentKey: approved.paymentKey,
        approvedAt: approved.approvedAt,
        method: approved.method,
        providerPayload: approved.raw,
      },
    });
    await tx.registration.update({
      where: { id: current.registration.id },
      data: { status: "CONFIRMED", confirmedAt: approved.approvedAt },
    });
    await tx.lecture.update({
      where: { id: current.registration.lectureId },
      data: { confirmedCount: { increment: 1 }, version: { increment: 1 } },
    });
    return "CONFIRMED" as const;
  });
  if (outcome === "REVIEW_REQUIRED") {
    throw new AppError("REVIEW_REQUIRED", "결제 확인이 필요합니다. 관리자에게 문의해 주세요.", 202);
  }
}

async function confirmationResult(registrationId: string) {
  const registration = await db.registration.findUniqueOrThrow({
    where: { id: registrationId },
    include: { lecture: true, payment: true },
  });
  return {
    registrationId: registration.id,
    status: registration.status,
    confirmedAt: registration.confirmedAt,
    lecture: {
      id: registration.lecture.id,
      topic: registration.lecture.topic,
      startsAt: registration.lecture.startsAt,
      venue: registration.lecture.venue,
    },
    amount: registration.payment?.amount,
  };
}
