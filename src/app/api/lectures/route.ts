import { failure, ok } from "@/lib/api";
import { listPublishedLectures } from "@/server/lecture/lecture-service";

export async function GET() {
  try {
    const lectures = await listPublishedLectures();
    return ok(
      lectures.map((lecture) => ({
        ...lecture,
        remainingSeats: lecture.capacity - lecture.occupiedCount,
      })),
    );
  } catch (error) {
    return failure(error);
  }
}
