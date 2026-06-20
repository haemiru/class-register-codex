import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { auth } from "@/auth";
import { db } from "@/lib/db";
import { dateTime, won } from "@/lib/format";
import { LectureActions } from "@/components/admin/lecture-actions";

export const dynamic = "force-dynamic";

export default async function AdminLecturePage({ params }: { params: Promise<{ lectureId: string }> }) {
  if (!(await auth())?.user) redirect("/admin/login");
  const { lectureId } = await params;
  const lecture = await db.lecture.findUnique({ where: { id: lectureId }, include: { registrations: { include: { payment: true }, orderBy: { createdAt: "desc" }, take: 100 } } });
  if (!lecture) notFound();
  return <div className="admin-shell">
    <div className="admin-head"><div><p className="eyebrow">{lecture.status}</p><h1>{lecture.topic}</h1><p className="muted">{dateTime.format(lecture.startsAt)} · {lecture.venue}</p></div><div className="actions"><Link className="button ghost" href={`/admin/lectures/${lecture.id}/edit`}>수정</Link><Link className="button ghost" href="/admin">목록</Link></div></div>
    <div className="admin-stats"><div className="stat"><strong>{lecture.capacity - lecture.occupiedCount}</strong><span>잔여 좌석</span></div><div className="stat"><strong>{lecture.confirmedCount}</strong><span>결제 확정</span></div><div className="stat"><strong>{won.format(lecture.feeAmount)}</strong><span>1인 참가비</span></div></div>
    <div className="panel" style={{ marginBottom: 28 }}><h2>운영 상태</h2><LectureActions lectureId={lecture.id} status={lecture.status} /></div>
    <div className="section-head" style={{ marginTop: 50 }}><div><p className="eyebrow">Registrations</p><h2>신청자 {lecture.registrations.length}명</h2></div></div>
    <div className="table-wrap"><table><thead><tr><th>신청자</th><th>연락처</th><th>신청 상태</th><th>결제</th><th>신청일</th></tr></thead><tbody>{lecture.registrations.length === 0 ? <tr><td colSpan={5}>아직 신청자가 없습니다.</td></tr> : lecture.registrations.map((registration) => <tr key={registration.id}><td><strong>{registration.participantName}</strong><br /><span className="muted">{registration.participantEmail}</span></td><td>{registration.participantPhone}</td><td><span className={`status ${registration.status}`}>{registration.status}</span></td><td>{registration.payment ? <><span className={`status ${registration.payment.status}`}>{registration.payment.status}</span><br />{won.format(registration.payment.amount)}</> : "-"}</td><td>{dateTime.format(registration.createdAt)}</td></tr>)}</tbody></table></div>
  </div>;
}
