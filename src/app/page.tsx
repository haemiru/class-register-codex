import { LectureCard } from "@/components/lecture/lecture-card";
import { listPublishedLectures } from "@/server/lecture/lecture-service";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const lectures = await listPublishedLectures();
  return (
    <>
      <section className="hero">
        <div className="hero-copy">
          <p className="eyebrow">Curated offline classes</p>
          <h1>배움이 삶의<br /><em>결</em>을 바꾸도록.</h1>
          <p className="hero-lead">한 번 듣고 잊는 강의보다, 오래 남아 일과 삶을 움직이는 수업을 엄선합니다.</p>
          <a className="button accent" href="#lectures">강의 둘러보기 <span aria-hidden>↓</span></a>
        </div>
        <aside className="hero-panel">
          <p className="hero-number">01</p>
          <h2>작고 깊은 클래스</h2>
          <p>제한된 인원, 밀도 높은 대화. 모든 수업은 배움에 집중할 수 있는 규모로 운영됩니다.</p>
        </aside>
      </section>
      <section className="section" id="lectures">
        <div className="section-head">
          <div><p className="eyebrow">Upcoming</p><h2>다가오는 강의</h2></div>
          <p>일정과 장소, 남은 자리를 확인하고 원하는 강의를 안전하게 신청하세요.</p>
        </div>
        {lectures.length > 0 ? <div className="lecture-grid">{lectures.map((lecture) => <LectureCard key={lecture.id} lecture={lecture} />)}</div> : <div className="empty-state">현재 신청 가능한 강의가 없습니다.<br />새로운 수업을 준비하고 있어요.</div>}
      </section>
    </>
  );
}
