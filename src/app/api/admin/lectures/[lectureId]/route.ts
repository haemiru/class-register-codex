import { failure, ok, readJson } from "@/lib/api";
import { db } from "@/lib/db";
import { AppError } from "@/lib/errors";
import { requireAdmin } from "@/server/auth/require-admin";
import { updateLecture } from "@/server/lecture/lecture-service";

export async function GET(
  _request: Request,
  context: { params: Promise<{ lectureId: string }> },
) {
  try {
    await requireAdmin();
    const { lectureId } = await context.params;
    const lecture = await db.lecture.findUnique({
      where: { id: lectureId },
      include: {
        registrations: {
          include: { payment: true },
          orderBy: { createdAt: "desc" },
          take: 100,
        },
      },
    });
    if (!lecture) throw new AppError("LECTURE_NOT_FOUND", "강의를 찾을 수 없습니다.", 404);
    return ok(lecture);
  } catch (error) {
    return failure(error);
  }
}

export async function PATCH(
  request: Request,
  context: { params: Promise<{ lectureId: string }> },
) {
  try {
    await requireAdmin();
    const { lectureId } = await context.params;
    return ok(await updateLecture(lectureId, await readJson(request)));
  } catch (error) {
    return failure(error);
  }
}
