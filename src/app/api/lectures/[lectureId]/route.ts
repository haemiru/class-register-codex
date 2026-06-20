import { failure, ok } from "@/lib/api";
import { getPublishedLecture } from "@/server/lecture/lecture-service";

export async function GET(
  _request: Request,
  context: { params: Promise<{ lectureId: string }> },
) {
  try {
    const { lectureId } = await context.params;
    const lecture = await getPublishedLecture(lectureId);
    return ok({ ...lecture, remainingSeats: lecture.capacity - lecture.occupiedCount });
  } catch (error) {
    return failure(error);
  }
}
