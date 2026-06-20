import { failure, ok, readJson } from "@/lib/api";
import { AppError } from "@/lib/errors";
import { createRegistration } from "@/server/registration/registration-service";

export async function POST(
  request: Request,
  context: { params: Promise<{ lectureId: string }> },
) {
  try {
    const { lectureId } = await context.params;
    const key = request.headers.get("idempotency-key");
    if (!key) throw new AppError("IDEMPOTENCY_KEY_REQUIRED", "멱등 키가 필요합니다.", 400);
    const result = await createRegistration(lectureId, await readJson(request), key);
    return ok(result, 201);
  } catch (error) {
    return failure(error);
  }
}
