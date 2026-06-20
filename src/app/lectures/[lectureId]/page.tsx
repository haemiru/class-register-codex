import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { dateOnly, dateTime, won } from "@/lib/format";
import { RegistrationForm } from "@/components/registration/registration-form";

export const dynamic = "force-dynamic";

export default async function LectureDetailPage({ params }: { params: Promise<{ lectureId: string }> }) {
  const { lectureId } = await params;
  const lecture = await db.lecture.findFirst({ where: { id: lectureId, status: "PUBLISHED" } });
  if (!lecture) notFound();
  const remaining = lecture.capacity - lecture.occupiedCount;
  const closed = remaining <= 0 || (lecture.registrationClosesAt?.getTime() ?? Infinity) <= Date.now();
  return (
    <div className="detail-shell">
      <section className="detail-main">
        <p className="eyebrow">Class detail · {dateOnly.format(lecture.startsAt)}</p>
        <h1 className="page-title">{lecture.topic}</h1>
        <p className="detail-description">{lecture.description}</p>
        <div className="detail-facts">
          <div className="fact"><span className="fact-label">일시</span><span className="fact-value">{dateTime.format(lecture.startsAt)}</span></div>
          <div className="fact"><span className="fact-label">장소</span><span className="fact-value">{lecture.venue}</span></div>
          <div className="fact"><span className="fact-label">참가비</span><span className="fact-value">{lecture.feeAmount === 0 ? "무료" : won.format(lecture.feeAmount)}</span></div>
          <div className="fact"><span className="fact-label">남은 자리</span><span className="fact-value">{remaining} / {lecture.capacity}명</span></div>
        </div>
      </section>
      <aside className="booking-panel">
        <p className="eyebrow">Reserve your seat</p>
        <h2>{closed ? "신청이 마감됐어요" : "자리를 예약하세요"}</h2>
        <p className="muted">결제가 완료된 순서로 신청이 확정됩니다.</p>
        <RegistrationForm lectureId={lecture.id} amount={lecture.feeAmount} soldOut={closed} />
      </aside>
    </div>
  );
}
