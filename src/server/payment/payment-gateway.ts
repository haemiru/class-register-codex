import type { Prisma } from "@prisma/client";

export type ConfirmPaymentInput = {
  paymentKey: string;
  orderId: string;
  amount: number;
  idempotencyKey: string;
};

export type ConfirmedPayment = {
  paymentKey: string;
  orderId: string;
  amount: number;
  method: string;
  approvedAt: Date;
  raw: Prisma.InputJsonObject;
};

export interface PaymentGateway {
  confirm(input: ConfirmPaymentInput): Promise<ConfirmedPayment>;
  get(paymentKey: string): Promise<ConfirmedPayment>;
}
