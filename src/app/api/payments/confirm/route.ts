import { failure, ok, readJson } from "@/lib/api";
import { AppError } from "@/lib/errors";
import { confirmPayment } from "@/server/payment/payment-service";

export async function POST(request: Request) {
  try {
    const key = request.headers.get("idempotency-key");
    if (!key) throw new AppError("IDEMPOTENCY_KEY_REQUIRED", "멱등 키가 필요합니다.", 400);
    return ok(await confirmPayment(await readJson(request), key));
  } catch (error) {
    return failure(error);
  }
}
