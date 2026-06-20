"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { won } from "@/lib/format";

export function RegistrationForm({ lectureId, amount, soldOut }: { lectureId: string; amount: number; soldOut: boolean }) {
  const router = useRouter();
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPending(true); setError("");
    const form = new FormData(event.currentTarget);
    const payload = {
      participantName: form.get("name"),
      participantEmail: form.get("email"),
      participantPhone: form.get("phone"),
      agreeTerms: form.get("terms") === "on",
      agreePrivacy: form.get("privacy") === "on",
    };
    try {
      const response = await fetch(`/api/lectures/${lectureId}/registrations`, {
        method: "POST",
        headers: { "Content-Type": "application/json", "Idempotency-Key": crypto.randomUUID() },
        body: JSON.stringify(payload),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error?.message ?? "신청을 시작하지 못했습니다.");
      router.push(`/checkout/${result.data.registrationId}?token=${encodeURIComponent(result.data.lookupToken)}`);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "신청을 시작하지 못했습니다.");
      setPending(false);
    }
  }

  return (
    <form className="form" onSubmit={submit}>
      <div className="field"><label htmlFor="name">이름</label><input id="name" name="name" autoComplete="name" maxLength={80} required /></div>
      <div className="field"><label htmlFor="email">이메일</label><input id="email" name="email" type="email" autoComplete="email" maxLength={254} required /></div>
      <div className="field"><label htmlFor="phone">휴대전화</label><input id="phone" name="phone" type="tel" inputMode="numeric" placeholder="01012345678" autoComplete="tel" required /></div>
      <label className="check"><input name="terms" type="checkbox" required /><span>강의 신청 및 취소 규정에 동의합니다.</span></label>
      <label className="check"><input name="privacy" type="checkbox" required /><span>신청 처리에 필요한 개인정보 수집·이용에 동의합니다.</span></label>
      {error && <div className="error-box" role="alert">{error}</div>}
      <button className="button accent" disabled={pending || soldOut}>{soldOut ? "신청 마감" : pending ? "좌석 확인 중…" : `${won.format(amount)} 결제하고 신청`}</button>
      <p className="muted" style={{ fontSize: ".78rem", margin: 0 }}>버튼을 누르면 결제하는 동안 10분간 좌석이 확보됩니다.</p>
    </form>
  );
}
