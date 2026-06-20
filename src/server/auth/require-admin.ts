import { auth } from "@/auth";
import { AppError } from "@/lib/errors";

export async function requireAdmin() {
  const session = await auth();
  if (!session?.user || session.user.role !== "ADMIN") {
    throw new AppError("UNAUTHORIZED", "관리자 로그인이 필요합니다.", 401);
  }
  return session.user;
}
