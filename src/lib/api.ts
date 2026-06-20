import { NextResponse } from "next/server";
import { ZodError } from "zod";
import { AppError, isAppError } from "./errors";

export function ok<T>(data: T, status = 200) {
  return NextResponse.json({ data, error: null, requestId: crypto.randomUUID() }, { status });
}

export function failure(error: unknown) {
  const requestId = crypto.randomUUID();

  if (error instanceof ZodError) {
    return NextResponse.json(
      {
        data: null,
        error: {
          code: "VALIDATION_ERROR",
          message: "입력값을 확인해 주세요.",
          fieldErrors: error.flatten().fieldErrors,
        },
        requestId,
      },
      { status: 400 },
    );
  }

  const appError = isAppError(error)
    ? error
    : new AppError("INTERNAL_ERROR", "요청을 처리하지 못했습니다.", 500);

  if (!isAppError(error)) console.error("Unhandled API error", { requestId, error });

  return NextResponse.json(
    {
      data: null,
      error: { code: appError.code, message: appError.message, details: appError.details },
      requestId,
    },
    { status: appError.status },
  );
}

export async function readJson(request: Request) {
  const type = request.headers.get("content-type") ?? "";
  if (!type.includes("application/json")) {
    throw new AppError("UNSUPPORTED_MEDIA_TYPE", "JSON 요청만 지원합니다.", 415);
  }
  return request.json();
}
