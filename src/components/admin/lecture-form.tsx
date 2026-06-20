"use client";

import type { Lecture } from "@prisma/client";
import { useState } from "react";
import { useRouter } from "next/navigation";

function localValue(value?: Date | string | null) {
  if (!value) return "";
  const date = new Date(value);
  const local = new Date(date.getTime() - date.getTimezoneOffset() * 60_000);
  return local.toISOString().slice(0, 16);
}

export function LectureForm({ lecture }: { lecture?: Lecture }) {
  const router = useRouter();
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);
  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault(); setPending(true); setError("");
    const form = new FormData(event.currentTarget);
    const payload = {
      topic: form.get("topic"), description: form.get("description"), venue: form.get("venue"),
      startsAt: new Date(String(form.get("startsAt"))).toISOString(),
      endsAt: new Date(String(form.get("endsAt"))).toISOString(),
      registrationClosesAt: form.get("registrationClosesAt") ? new Date(String(form.get("registrationClosesAt"))).toISOString() : null,
      capacity: Number(form.get("capacity")), feeAmount: Number(form.get("feeAmount")),
    };
    try {
      const response = await fetch(lecture ? `/api/admin/lectures/${lecture.id}` : "/api/admin/lectures", {
        method: lecture ? "PATCH" : "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error?.message ?? "저장하지 못했습니다.");
      router.push(`/admin/lectures/${result.data.id}`); router.refresh();
    } catch (caught) { setError(caught instanceof Error ? caught.message : "저장하지 못했습니다."); setPending(false); }
  }
  return <form className="admin-form panel" onSubmit={submit}>
    <div className="field"><label htmlFor="topic">강의 주제</label><input id="topic" name="topic" defaultValue={lecture?.topic} maxLength={120} required /></div>
    <div className="field"><label htmlFor="description">강의 소개</label><textarea id="description" name="description" defaultValue={lecture?.description} maxLength={5000} required /></div>
    <div className="admin-form-grid">
      <div className="field"><label htmlFor="startsAt">시작 일시</label><input id="startsAt" name="startsAt" type="datetime-local" defaultValue={localValue(lecture?.startsAt)} required /></div>
      <div className="field"><label htmlFor="endsAt">종료 일시</label><input id="endsAt" name="endsAt" type="datetime-local" defaultValue={localValue(lecture?.endsAt)} required /></div>
    </div>
    <div className="field"><label htmlFor="registrationClosesAt">신청 마감</label><input id="registrationClosesAt" name="registrationClosesAt" type="datetime-local" defaultValue={localValue(lecture?.registrationClosesAt)} /></div>
    <div className="field"><label htmlFor="venue">장소</label><input id="venue" name="venue" defaultValue={lecture?.venue} maxLength={200} required /></div>
    <div className="admin-form-grid">
      <div className="field"><label htmlFor="capacity">참석 가능 인원</label><input id="capacity" name="capacity" type="number" min={1} max={10000} defaultValue={lecture?.capacity ?? 20} required /></div>
      <div className="field"><label htmlFor="feeAmount">참가비 (원)</label><input id="feeAmount" name="feeAmount" type="number" min={0} step={100} defaultValue={lecture?.feeAmount ?? 0} disabled={lecture?.status !== undefined && lecture.status !== "DRAFT"} required /></div>
    </div>
    {lecture?.status !== undefined && lecture.status !== "DRAFT" && <input type="hidden" name="feeAmount" value={lecture.feeAmount} />}
    {error && <div className="error-box" role="alert">{error}</div>}
    <div className="actions"><button className="button accent" disabled={pending}>{pending ? "저장 중…" : lecture ? "변경사항 저장" : "강의 초안 만들기"}</button><button type="button" className="button ghost" onClick={() => router.back()}>취소</button></div>
  </form>;
}
