import type { Lecture } from "@prisma/client";
import Link from "next/link";
import { dateTime, won } from "@/lib/format";

export function LectureCard({ lecture }: { lecture: Lecture }) {
  const remaining = lecture.capacity - lecture.occupiedCount;
  const date = new Intl.DateTimeFormat("en-US", { timeZone: "Asia/Seoul", day: "2-digit" }).format(lecture.startsAt);
  const month = new Intl.DateTimeFormat("en-US", { timeZone: "Asia/Seoul", month: "short" }).format(lecture.startsAt);
  return (
    <Link href={`/lectures/${lecture.id}`} className="lecture-card">
      <div className="card-top">
        <div className="date-block"><span className="date-day">{date}</span><span className="date-month">{month}</span></div>
        <span className={`badge ${remaining === 0 ? "sold" : ""}`}>{remaining === 0 ? "마감" : `${remaining}자리 남음`}</span>
      </div>
      <h3>{lecture.topic}</h3>
      <p className="lecture-meta">{dateTime.format(lecture.startsAt)}<br />{lecture.venue}</p>
      <div className="card-bottom"><span className="price">{lecture.feeAmount === 0 ? "무료" : won.format(lecture.feeAmount)}</span><span className="arrow" aria-hidden>↗</span></div>
    </Link>
  );
}
