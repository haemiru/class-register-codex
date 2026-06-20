import Link from "next/link";
import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { db } from "@/lib/db";
import { dateTime, won } from "@/lib/format";

export const dynamic = "force-dynamic";

export default async function AdminPaymentsPage() {
  if (!(await auth())?.user) redirect("/admin/login");
  const payments = await db.payment.findMany({ include: { registration: { include: { lecture: true } } }, orderBy: { createdAt: "desc" }, take: 100 });
  return <div className="admin-shell"><div className="admin-head"><div><p className="eyebrow">Payments</p><h1>결제 내역</h1></div><Link className="button ghost" href="/admin">운영 홈</Link></div><div className="table-wrap"><table><thead><tr><th>주문</th><th>강의 / 신청자</th><th>결제 상태</th><th>금액</th><th>승인 일시</th></tr></thead><tbody>{payments.length === 0 ? <tr><td colSpan={5}>결제 내역이 없습니다.</td></tr> : payments.map((payment) => <tr key={payment.id}><td><span className="muted">{payment.orderId}</span></td><td><Link href={`/admin/lectures/${payment.registration.lecture.id}`}><strong>{payment.registration.lecture.topic}</strong></Link><br />{payment.registration.participantName}</td><td><span className={`status ${payment.status}`}>{payment.status}</span>{payment.failureMessage && <><br /><span className="danger">{payment.failureMessage}</span></>}</td><td>{won.format(payment.amount)}</td><td>{payment.approvedAt ? dateTime.format(payment.approvedAt) : "-"}</td></tr>)}</tbody></table></div></div>;
}
