"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";

type State = { status: "loading" | "success" | "error"; message?: string; topic?: string; registrationId?: string };

export function PaymentResult() {
  const params = useSearchParams();
  const [state, setState] = useState<State>({ status: "loading" });

  useEffect(() => {
    const paymentKey = params.get("paymentKey");
    const orderId = params.get("orderId");
    const amount = Number(params.get("amount"));
    if (!paymentKey || !orderId || !Number.isInteger(amount)) {
      setState({ status: "error", message: "결제 결과 정보가 올바르지 않습니다." });
      return;
    }
    fetch("/api/payments/confirm", {
      method: "POST",
      headers: { "Content-Type": "application/json", "Idempotency-Key": `confirm:${orderId}` },
      body: JSON.stringify({ paymentKey, orderId, amount }),
    })
      .then(async (response) => {
        const result = await response.json();
        if (!response.ok) throw new Error(result.error?.message ?? "결제 확인에 실패했습니다.");
        setState({ status: "success", topic: result.data.lecture.topic, registrationId: result.data.registrationId });
      })
      .catch((error) => setState({ status: "error", message: error.message }));
  }, [params]);

  if (state.status === "loading") return <div className="panel"><p className="eyebrow">Verifying</p><h1>결제를 확인하고 있어요.</h1><p className="muted">창을 닫지 말고 잠시 기다려 주세요.</p></div>;
  if (state.status === "error") return <div className="panel"><p className="eyebrow danger">Payment issue</p><h1>확인이 필요합니다.</h1><p>{state.message}</p><Link href="/" className="button ghost">홈으로 돌아가기</Link></div>;
  return <div className="panel"><div className="result-icon" aria-hidden>✓</div><p className="eyebrow">Reservation complete</p><h1>신청이 확정됐습니다.</h1><p><strong>{state.topic}</strong><br />신청번호 {state.registrationId}</p><Link href="/" className="button accent">다른 강의 보기</Link></div>;
}
