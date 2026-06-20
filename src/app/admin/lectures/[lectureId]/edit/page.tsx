import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { auth } from "@/auth";
import { db } from "@/lib/db";
import { LectureForm } from "@/components/admin/lecture-form";

export default async function EditLecturePage({ params }: { params: Promise<{ lectureId: string }> }) {
  if (!(await auth())?.user) redirect("/admin/login");
  const { lectureId } = await params;
  const lecture = await db.lecture.findUnique({ where: { id: lectureId } });
  if (!lecture) notFound();
  return <div className="admin-shell"><div className="admin-head"><div><p className="eyebrow">Edit lecture</p><h1>강의 수정</h1></div><Link className="button ghost" href={`/admin/lectures/${lecture.id}`}>상세로</Link></div><LectureForm lecture={lecture} /></div>;
}
