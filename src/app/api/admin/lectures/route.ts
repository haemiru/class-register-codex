import { failure, ok, readJson } from "@/lib/api";
import { db } from "@/lib/db";
import { requireAdmin } from "@/server/auth/require-admin";
import { createLecture } from "@/server/lecture/lecture-service";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    await requireAdmin();
    return ok(await db.lecture.findMany({ orderBy: { startsAt: "desc" }, take: 100 }));
  } catch (error) {
    return failure(error);
  }
}

export async function POST(request: Request) {
  try {
    const admin = await requireAdmin();
    return ok(await createLecture(await readJson(request), admin.id), 201);
  } catch (error) {
    return failure(error);
  }
}
