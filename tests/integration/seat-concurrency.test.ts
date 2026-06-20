import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { db } from "@/lib/db";

const databaseSuite = process.env.RUN_DB_TESTS === "1" ? describe : describe.skip;
let lectureId = "";
let adminId = "";

databaseSuite("seat concurrency", () => {
  beforeAll(async () => {
    process.env.AUTH_SECRET ??= "test-auth-secret-at-least-thirty-two-characters";
    process.env.CRON_SECRET ??= "test-cron-secret-long-enough";
    process.env.PII_HASH_PEPPER ??= "test-hash-pepper-long-enough";
    process.env.PAYMENT_PROVIDER = "mock";
    process.env.APP_BASE_URL ??= "http://localhost:3000";
    process.env.HOLD_MINUTES = "10";
    const admin = await db.adminUser.create({
      data: { email: `test-${crypto.randomUUID()}@example.com`, name: "Test", passwordHash: "unused" },
    });
    adminId = admin.id;
    const lecture = await db.lecture.create({
      data: {
        topic: "Concurrency test",
        description: "This lecture exists only for the database concurrency test.",
        startsAt: new Date(Date.now() + 86_400_000),
        endsAt: new Date(Date.now() + 90_000_000),
        registrationClosesAt: new Date(Date.now() + 80_000_000),
        venue: "Test room",
        capacity: 1,
        feeAmount: 1000,
        status: "PUBLISHED",
        createdById: admin.id,
      },
    });
    lectureId = lecture.id;
  });

  afterAll(async () => {
    if (lectureId) {
      const registrations = await db.registration.findMany({ where: { lectureId }, select: { id: true } });
      await db.payment.deleteMany({ where: { registrationId: { in: registrations.map((item) => item.id) } } });
      await db.registration.deleteMany({ where: { lectureId } });
      await db.lecture.delete({ where: { id: lectureId } });
    }
    if (adminId) await db.adminUser.delete({ where: { id: adminId } });
    await db.$disconnect();
  });

  it("allows exactly one hold for the final seat", async () => {
    const { createRegistration } = await import("@/server/registration/registration-service");
    const attempts = await Promise.allSettled(
      Array.from({ length: 20 }, (_, index) =>
        createRegistration(
          lectureId,
          {
            participantName: `참여자 ${index}`,
            participantEmail: `person${index}@example.com`,
            participantPhone: "01012345678",
            agreeTerms: true,
            agreePrivacy: true,
          },
          `concurrency-${crypto.randomUUID()}`,
        ),
      ),
    );
    expect(attempts.filter((result) => result.status === "fulfilled")).toHaveLength(1);
    const lecture = await db.lecture.findUniqueOrThrow({ where: { id: lectureId } });
    expect(lecture.occupiedCount).toBe(1);
  });
});
