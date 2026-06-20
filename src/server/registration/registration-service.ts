import { Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import { env } from "@/lib/env";
import { AppError } from "@/lib/errors";
import { createLookupToken, hashLookupToken, stableHash } from "@/lib/security";
import { registrationInputSchema } from "@/lib/validation";

function orderId() {
  return `order_${crypto.randomUUID().replaceAll("-", "")}`;
}

export async function createRegistration(lectureId: string, raw: unknown, idempotencyKey: string) {
  if (idempotencyKey.length < 8 || idempotencyKey.length > 100) {
    throw new AppError("INVALID_IDEMPOTENCY_KEY", "유효한 멱등 키가 필요합니다.", 400);
  }
  const input = registrationInputSchema.parse(raw);
  const requestHash = stableHash({ lectureId, input });
  const existing = await db.idempotencyRecord.findUnique({
    where: { scope_key: { scope: "registration.create", key: idempotencyKey } },
  });
  if (existing) {
    if (existing.requestHash !== requestHash) {
      throw new AppError("IDEMPOTENCY_CONFLICT", "같은 멱등 키를 다른 요청에 사용할 수 없습니다.", 409);
    }
    if (existing.resourceId) {
      return registrationResult(existing.resourceId, createLookupToken(idempotencyKey).token);
    }
  }

  const { token, hash } = createLookupToken(idempotencyKey);
  const now = new Date();
  const holdExpiresAt = new Date(now.getTime() + env().HOLD_MINUTES * 60_000);

  try {
    const registration = await db.$transaction(async (tx) => {
      await tx.idempotencyRecord.create({
        data: {
          scope: "registration.create",
          key: idempotencyKey,
          requestHash,
          expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
        },
      });

      const updated = await tx.$executeRaw`
        UPDATE "lectures"
        SET "occupiedCount" = "occupiedCount" + 1,
            "version" = "version" + 1,
            "updatedAt" = NOW()
        WHERE "id" = ${lectureId}
          AND "status" = 'PUBLISHED'::"LectureStatus"
          AND "occupiedCount" < "capacity"
          AND ("registrationClosesAt" IS NULL OR "registrationClosesAt" > NOW())
      `;
      if (updated !== 1) {
        const lecture = await tx.lecture.findUnique({ where: { id: lectureId } });
        if (!lecture) throw new AppError("LECTURE_NOT_FOUND", "강의를 찾을 수 없습니다.", 404);
        if (lecture.occupiedCount >= lecture.capacity) {
          throw new AppError("SOLD_OUT", "잔여 좌석이 없습니다.", 409);
        }
        throw new AppError("LECTURE_UNAVAILABLE", "현재 신청할 수 없는 강의입니다.", 409);
      }

      const lecture = await tx.lecture.findUniqueOrThrow({ where: { id: lectureId } });
      const order = orderId();
      const created = await tx.registration.create({
        data: {
          lectureId,
          orderId: order,
          participantName: input.participantName,
          participantEmail: input.participantEmail,
          participantPhone: input.participantPhone,
          agreedTermsAt: now,
          agreedPrivacyAt: now,
          priceSnapshot: lecture.feeAmount,
          holdExpiresAt,
          lookupTokenHash: hash,
          payment: {
            create: {
              provider: lecture.feeAmount === 0 || env().PAYMENT_PROVIDER !== "toss" ? "MOCK" : "TOSS",
              orderId: order,
              amount: lecture.feeAmount,
            },
          },
        },
      });
      await tx.idempotencyRecord.update({
        where: { scope_key: { scope: "registration.create", key: idempotencyKey } },
        data: { resourceId: created.id, responseCode: 201 },
      });
      return created;
    });
    return registrationResult(registration.id, token);
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      const retry = await db.idempotencyRecord.findUnique({
        where: { scope_key: { scope: "registration.create", key: idempotencyKey } },
      });
      if (retry?.resourceId && retry.requestHash === requestHash) {
        return registrationResult(retry.resourceId, createLookupToken(idempotencyKey).token);
      }
    }
    throw error;
  }
}

async function registrationResult(registrationId: string, lookupToken?: string) {
  const registration = await db.registration.findUniqueOrThrow({
    where: { id: registrationId },
    include: { lecture: true },
  });
  return {
    registrationId: registration.id,
    orderId: registration.orderId,
    amount: registration.priceSnapshot,
    orderName: registration.lecture.topic,
    holdExpiresAt: registration.holdExpiresAt,
    lookupToken,
  };
}

export async function getRegistrationByToken(id: string, token: string) {
  if (!token || token.length > 100) throw new AppError("FORBIDDEN", "조회 권한이 없습니다.", 403);
  const registration = await db.registration.findUnique({
    where: { id },
    include: { lecture: true, payment: true },
  });
  if (!registration || registration.lookupTokenHash !== hashLookupToken(token)) {
    throw new AppError("FORBIDDEN", "조회 권한이 없습니다.", 403);
  }
  return registration;
}

export async function expireHolds(limit = 100) {
  const expired = await db.registration.findMany({
    where: { status: "PENDING_PAYMENT", holdExpiresAt: { lt: new Date() } },
    select: { id: true, lectureId: true },
    take: limit,
    orderBy: { holdExpiresAt: "asc" },
  });
  let count = 0;
  for (const item of expired) {
    await db.$transaction(async (tx) => {
      const changed = await tx.registration.updateMany({
        where: { id: item.id, status: "PENDING_PAYMENT", holdExpiresAt: { lt: new Date() } },
        data: { status: "EXPIRED" },
      });
      if (changed.count === 1) {
        await tx.payment.updateMany({
          where: { registrationId: item.id, status: "INITIATED" },
          data: { status: "CANCELLED", failureCode: "HOLD_EXPIRED" },
        });
        await tx.lecture.update({
          where: { id: item.lectureId },
          data: { occupiedCount: { decrement: 1 }, version: { increment: 1 } },
        });
        count += 1;
      }
    });
  }
  return count;
}
