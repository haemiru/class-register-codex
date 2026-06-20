import Link from "next/link";
import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { LectureForm } from "@/components/admin/lecture-form";

export default async function NewLecturePage() {
  if (!(await auth())?.user) redirect("/admin/login");
  return <div className="admin-shell"><div className="admin-head"><div><p className="eyebrow">New lecture</p><h1>새 강의 만들기</h1></div><Link className="button ghost" href="/admin">목록으로</Link></div><LectureForm /></div>;
}
