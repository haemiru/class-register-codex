import { PrismaClient } from "@prisma/client";
import { hash } from "bcryptjs";

const prisma = new PrismaClient();

async function main() {
  const email = (process.env.ADMIN_SEED_EMAIL ?? "admin@example.com").toLowerCase();
  const password = process.env.ADMIN_SEED_PASSWORD;
  if (!password || password.length < 12) {
    throw new Error("ADMIN_SEED_PASSWORD must be at least 12 characters.");
  }

  const admin = await prisma.adminUser.upsert({
    where: { email },
    update: {},
    create: {
      email,
      name: "강의 관리자",
      passwordHash: await hash(password, 12),
    },
  });

  const lectureCount = await prisma.lecture.count();
  if (lectureCount === 0) {
    const startsAt = new Date(Date.now() + 14 * 24 * 60 * 60 * 1000);
    startsAt.setHours(19, 0, 0, 0);
    const endsAt = new Date(startsAt.getTime() + 2 * 60 * 60 * 1000);
    await prisma.lecture.create({
      data: {
        topic: "생성형 AI를 활용한 업무 자동화",
        description: "반복 업무를 구조화하고 생성형 AI로 안전하게 자동화하는 실습형 강의입니다.",
        startsAt,
        endsAt,
        registrationClosesAt: startsAt,
        venue: "서울 성수동 클래스룸 A",
        capacity: 20,
        feeAmount: 30000,
        status: "PUBLISHED",
        createdById: admin.id,
      },
    });
  }
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(async () => prisma.$disconnect());
