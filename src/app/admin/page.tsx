import Link from "next/link";
import { redirect } from "next/navigation";
import { auth, signOut } from "@/auth";
import { db } from "@/lib/db";
import { dateTime, won } from "@/lib/format";

export const dynamic = "force-dynamic";

export default async function AdminDashboard() {
  const session = await auth(); if (!session?.user) redirect("/admin/login");
  const [lectures, total, open, review] = await Promise.all([
    db.lecture.findMany({ orderBy: { startsAt: "desc" }, take: 100 }),
    db.lecture.count(), db.lecture.count({ where: { status: "PUBLISHED" } }),
    db.payment.count({ where: { status: "REVIEW_REQUIRED" } }),
  ]);
  return <div className="admin-shell">
    <div className="admin-head"><div><p className="eyebrow">Operations</p><h1>강의 운영</h1><p className="muted">안녕하세요, {session.user.name}님.</p></div><div className="actions"><Link className="button accent" href="/admin/lectures/new">새 강의</Link><Link className="button ghost" href="/admin/payments">결제 내역</Link><form action={async () => { "use server"; await signOut({ redirectTo: "/" }); }}><button className="button ghost">로그아웃</button></form></div></div>
    <div className="admin-stats"><div className="stat"><strong>{total}</strong><span>전체 강의</span></div><div className="stat"><strong>{open}</strong><span>공개 중</span></div><div className="stat"><strong>{review}</strong><span>결제 확인 필요</span></div></div>
    <div className="table-wrap"><table><thead><tr><th>강의</th><th>일시</th><th>상태</th><th>인원</th><th>참가비</th></tr></thead><tbody>{lectures.map((lecture) => <tr key={lecture.id}><td><Link href={`/admin/lectures/${lecture.id}`}><strong>{lecture.topic}</strong></Link></td><td>{dateTime.format(lecture.startsAt)}</td><td><span className={`status ${lecture.status}`}>{lecture.status}</span></td><td>{lecture.confirmedCount} 확정 / {lecture.capacity}</td><td>{won.format(lecture.feeAmount)}</td></tr>)}</tbody></table></div>
  </div>;
}
