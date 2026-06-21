import { AppError } from "@/lib/errors";
import { env } from "@/lib/env";
import type { ConfirmedPayment, ConfirmPaymentInput, PaymentGateway } from "./payment-gateway";
import type { PaymentProvider } from "@prisma/client";

class MockGateway implements PaymentGateway {
  async confirm(input: ConfirmPaymentInput): Promise<ConfirmedPayment> {
    return {
      paymentKey: input.paymentKey,
      orderId: input.orderId,
      amount: input.amount,
      method: "MOCK_CARD",
      approvedAt: new Date(),
      raw: { testMode: true },
    };
  }

  async get(paymentKey: string): Promise<ConfirmedPayment> {
    throw new AppError("PAYMENT_NOT_FOUND", `Mock payment ${paymentKey} not found`, 404);
  }
}

class TossGateway implements PaymentGateway {
  private headers(idempotencyKey?: string) {
    const secret = env().TOSS_SECRET_KEY;
    if (!secret) throw new AppError("PAYMENT_NOT_CONFIGURED", "결제 설정이 완료되지 않았습니다.", 503);
    return {
      Authorization: `Basic ${Buffer.from(`${secret}:`).toString("base64")}`,
      "Content-Type": "application/json",
      ...(idempotencyKey ? { "Idempotency-Key": idempotencyKey } : {}),
    };
  }

  async confirm(input: ConfirmPaymentInput): Promise<ConfirmedPayment> {
    const response = await fetch("https://api.tosspayments.com/v1/payments/confirm", {
      method: "POST",
      headers: this.headers(input.idempotencyKey),
      body: JSON.stringify({
        paymentKey: input.paymentKey,
        orderId: input.orderId,
        amount: input.amount,
      }),
      cache: "no-store",
    });
    const raw = (await response.json()) as Record<string, unknown>;
    if (!response.ok) {
      throw new AppError("PAYMENT_CONFIRM_FAILED", "카드 승인을 완료하지 못했습니다.", 502);
    }
    return normalizeToss(raw);
  }

  async get(paymentKey: string): Promise<ConfirmedPayment> {
    const response = await fetch(
      `https://api.tosspayments.com/v1/payments/${encodeURIComponent(paymentKey)}`,
      { headers: this.headers(), cache: "no-store" },
    );
    const raw = (await response.json()) as Record<string, unknown>;
    if (!response.ok) throw new AppError("PAYMENT_LOOKUP_FAILED", "결제 조회에 실패했습니다.", 502);
    return normalizeToss(raw);
  }
}

function normalizeToss(raw: Record<string, unknown>): ConfirmedPayment {
  return {
    paymentKey: String(raw.paymentKey),
    orderId: String(raw.orderId),
    amount: Number(raw.totalAmount),
    method: String(raw.method ?? "CARD"),
    approvedAt: new Date(String(raw.approvedAt)),
    raw: {
      status: String(raw.status ?? ""),
      method: String(raw.method ?? ""),
      totalAmount: Number(raw.totalAmount),
      approvedAt: String(raw.approvedAt ?? ""),
    },
  };
}

export function paymentGateway(provider?: PaymentProvider): PaymentGateway {
  const useToss = provider ? provider === "TOSS" : env().PAYMENT_PROVIDER === "toss";
  return useToss ? new TossGateway() : new MockGateway();
}
