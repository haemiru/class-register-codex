import { describe, expect, it } from "vitest";
import { lectureInputSchema, paymentConfirmSchema, registrationInputSchema } from "@/lib/validation";

describe("lecture validation", () => {
  const valid = {
    topic: "업무 자동화 강의",
    description: "실제 업무를 자동화하는 방법을 단계별로 실습합니다.",
    startsAt: "2027-01-20T10:00:00.000Z",
    endsAt: "2027-01-20T12:00:00.000Z",
    registrationClosesAt: "2027-01-20T09:00:00.000Z",
    venue: "서울 클래스룸",
    capacity: 20,
    feeAmount: 30000,
  };

  it("accepts a valid lecture", () => {
    expect(lectureInputSchema.parse(valid).capacity).toBe(20);
  });

  it("rejects an end time before the start", () => {
    expect(() => lectureInputSchema.parse({ ...valid, endsAt: valid.startsAt })).toThrow();
  });

  it("rejects negative fees", () => {
    expect(() => lectureInputSchema.parse({ ...valid, feeAmount: -1 })).toThrow();
  });
});

describe("registration and payment validation", () => {
  it("normalizes a Korean phone number", () => {
    const result = registrationInputSchema.parse({
      participantName: "홍길동",
      participantEmail: "USER@example.com",
      participantPhone: "010-1234-5678",
      agreeTerms: true,
      agreePrivacy: true,
    });
    expect(result.participantPhone).toBe("01012345678");
    expect(result.participantEmail).toBe("user@example.com");
  });

  it("requires integer payment amounts", () => {
    expect(() => paymentConfirmSchema.parse({ paymentKey: "pay_key", orderId: "order_1", amount: 1.5 })).toThrow();
  });
});
