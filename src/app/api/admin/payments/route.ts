import { PaymentStatus } from "@prisma/client";
import { failure, ok } from "@/lib/api";
import { db } from "@/lib/db";
import { requireAdmin } from "@/server/auth/require-admin";

export async function GET(request: Request) {
  try {
    await requireAdmin();
    const requested = new URL(request.url).searchParams.get("status");
    const status = Object.values(PaymentStatus).includes(requested as PaymentStatus)
      ? (requested as PaymentStatus)
      : undefined;
    return ok(
      await db.payment.findMany({
        where: status ? { status } : undefined,
        include: { registration: { include: { lecture: true } } },
        orderBy: { createdAt: "desc" },
        take: 100,
      }),
    );
  } catch (error) {
    return failure(error);
  }
}
