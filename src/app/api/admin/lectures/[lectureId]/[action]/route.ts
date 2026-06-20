import type { LectureStatus } from "@prisma/client";
import { failure, ok } from "@/lib/api";
import { AppError } from "@/lib/errors";
import { requireAdmin } from "@/server/auth/require-admin";
import { transitionLecture } from "@/server/lecture/lecture-service";

const targets: Record<string, LectureStatus> = {
  publish: "PUBLISHED",
  unpublish: "DRAFT",
  close: "CLOSED",
  cancel: "CANCELLED",
};

export async function POST(
  _request: Request,
  context: { params: Promise<{ lectureId: string; action: string }> },
) {
  try {
    await requireAdmin();
    const { lectureId, action } = await context.params;
    const target = targets[action];
    if (!target) throw new AppError("NOT_FOUND", "지원하지 않는 작업입니다.", 404);
    return ok(await transitionLecture(lectureId, target));
  } catch (error) {
    return failure(error);
  }
}
