import { z } from "zod";

export const lectureInputSchema = z
  .object({
    topic: z.string().trim().min(2).max(120),
    description: z.string().trim().min(10).max(5000),
    startsAt: z.coerce.date(),
    endsAt: z.coerce.date(),
    venue: z.string().trim().min(1).max(200),
    capacity: z.coerce.number().int().min(1).max(10000),
    feeAmount: z.coerce.number().int().min(0).max(100_000_000),
    registrationClosesAt: z.coerce.date().nullable().optional(),
  })
  .refine((value) => value.endsAt > value.startsAt, {
    message: "종료 시간은 시작 시간보다 늦어야 합니다.",
    path: ["endsAt"],
  })
  .refine(
    (value) => !value.registrationClosesAt || value.registrationClosesAt <= value.startsAt,
    { message: "신청 마감은 강의 시작 이전이어야 합니다.", path: ["registrationClosesAt"] },
  );

export const registrationInputSchema = z.object({
  participantName: z.string().trim().min(1).max(80),
  participantEmail: z.string().trim().toLowerCase().email().max(254),
  participantPhone: z
    .string()
    .transform((value) => value.replace(/[^0-9]/g, ""))
    .pipe(z.string().regex(/^01[016789][0-9]{7,8}$/)),
  agreeTerms: z.literal(true),
  agreePrivacy: z.literal(true),
});

export const paymentConfirmSchema = z.object({
  paymentKey: z.string().min(3).max(200),
  orderId: z.string().min(3).max(64),
  amount: z.number().int().min(0),
});
