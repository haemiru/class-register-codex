import { LectureStatus } from "@prisma/client";
import { db } from "@/lib/db";
import { AppError } from "@/lib/errors";
import { lectureInputSchema } from "@/lib/validation";

export async function listPublishedLectures() {
  return db.lecture.findMany({
    where: { status: "PUBLISHED", startsAt: { gt: new Date() } },
    orderBy: { startsAt: "asc" },
    take: 50,
  });
}

export async function getPublishedLecture(id: string) {
  const lecture = await db.lecture.findFirst({ where: { id, status: "PUBLISHED" } });
  if (!lecture) throw new AppError("LECTURE_NOT_FOUND", "강의를 찾을 수 없습니다.", 404);
  return lecture;
}

export async function createLecture(raw: unknown, adminId: string) {
  const input = lectureInputSchema.parse(raw);
  return db.lecture.create({
    data: {
      ...input,
      registrationClosesAt: input.registrationClosesAt ?? input.startsAt,
      createdById: adminId,
    },
  });
}

export async function updateLecture(id: string, raw: unknown) {
  const input = lectureInputSchema.parse(raw);
  const current = await db.lecture.findUnique({ where: { id } });
  if (!current) throw new AppError("LECTURE_NOT_FOUND", "강의를 찾을 수 없습니다.", 404);
  if (input.capacity < current.occupiedCount) {
    throw new AppError("CAPACITY_BELOW_OCCUPIED", "정원을 현재 점유 인원보다 줄일 수 없습니다.", 409);
  }
  if (current.status !== "DRAFT" && input.feeAmount !== current.feeAmount) {
    throw new AppError("FEE_LOCKED", "공개된 강의의 참가비는 변경할 수 없습니다.", 409);
  }
  return db.lecture.update({
    where: { id },
    data: {
      ...input,
      registrationClosesAt: input.registrationClosesAt ?? input.startsAt,
      version: { increment: 1 },
    },
  });
}

const allowedTransitions: Record<LectureStatus, LectureStatus[]> = {
  DRAFT: ["PUBLISHED", "CANCELLED"],
  PUBLISHED: ["DRAFT", "CLOSED", "CANCELLED"],
  CLOSED: ["CANCELLED"],
  CANCELLED: [],
};

export async function transitionLecture(id: string, target: LectureStatus) {
  const current = await db.lecture.findUnique({ where: { id } });
  if (!current) throw new AppError("LECTURE_NOT_FOUND", "강의를 찾을 수 없습니다.", 404);
  if (!allowedTransitions[current.status].includes(target)) {
    throw new AppError("INVALID_LECTURE_TRANSITION", "허용되지 않는 강의 상태 변경입니다.", 409);
  }
  return db.lecture.update({
    where: { id },
    data: { status: target, version: { increment: 1 } },
  });
}
