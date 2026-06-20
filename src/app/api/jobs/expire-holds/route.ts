import { failure, ok } from "@/lib/api";
import { env } from "@/lib/env";
import { AppError } from "@/lib/errors";
import { expireHolds } from "@/server/registration/registration-service";

export async function POST(request: Request) {
  try {
    if (request.headers.get("authorization") !== `Bearer ${env().CRON_SECRET}`) {
      throw new AppError("UNAUTHORIZED", "인증되지 않은 작업 요청입니다.", 401);
    }
    return ok({ expired: await expireHolds() });
  } catch (error) {
    return failure(error);
  }
}
