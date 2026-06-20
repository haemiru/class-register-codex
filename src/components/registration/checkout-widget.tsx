"use client";

import { useEffect, useState } from "react";
import { loadTossPayments, ANONYMOUS } from "@tosspayments/tosspayments-sdk";
import { won } from "@/lib/format";

type Props = {
  registrationId: string;
  token: string;
  orderId: string;
  orderName: string;
  amount: number;
  customerName: string;
  customerEmail: string;
  holdExpiresAt: string;
};

export function CheckoutWidget(props: Props) {
  const [seconds, setSeconds] = useState(() => Math.max(0, Math.floor((new Date(props.holdExpiresAt).getTime() - Date.now()) / 1000)));
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const provider = props.amount === 0 ? "mock" : process.env.NEXT_PUBLIC_PAYMENT_PROVIDER ?? "mock";

  useEffect(() => {
    const timer = setInterval(() => setSeconds(Math.max(0, Math.floor((new Date(props.holdExpiresAt).getTime() - Date.now()) / 1000))), 1000);
    return () => clearInterval(timer);
  }, [props.holdExpiresAt]);

  async function pay() {
    if (seconds <= 0) return;
    setPending(true); setError("");
    const successUrl = `${window.location.origin}/payments/success?registrationId=${props.registrationId}&token=${encodeURIComponent(props.token)}`;
    const failUrl = `${window.location.origin}/payments/fail?registrationId=${props.registrationId}&token=${encodeURIComponent(props.token)}`;
    try {
      if (provider === "mock") {
        const query = new URLSearchParams({
          registrationId: props.registrationId,
          token: props.token,
          paymentKey: `mock_${crypto.randomUUID()}`,
          orderId: props.orderId,
          amount: String(props.amount),
        });
        window.location.href = `/payments/success?${query}`;
        return;
      }
      const clientKey = process.env.NEXT_PUBLIC_TOSS_CLIENT_KEY;
      if (!clientKey) throw new Error("결제 클라이언트 키가 설정되지 않았습니다.");
      const tossPayments = await loadTossPayments(clientKey);
      const payment = tossPayments.payment({ customerKey: ANONYMOUS });
      await payment.requestPayment({
        method: "CARD",
        amount: { currency: "KRW", value: props.amount },
        orderId: props.orderId,
        orderName: props.orderName,
        customerEmail: props.customerEmail,
        customerName: props.customerName,
        successUrl,
        failUrl,
        card: { flowMode: "DEFAULT", useEscrow: false, useCardPoint: false, useAppCardOnly: false },
      });
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "결제창을 열지 못했습니다.");
      setPending(false);
    }
  }

  const minutes = String(Math.floor(seconds / 60)).padStart(2, "0");
  const rest = String(seconds % 60).padStart(2, "0");
  return (
    <div className="panel">
      <p className="eyebrow">Secure checkout</p>
      <h2>카드결제</h2>
      <p className="notice">좌석 확보 남은 시간 <span className="countdown" aria-live="polite">{minutes}:{rest}</span></p>
      <div className="order-row"><span>결제 수단</span><strong>신용·체크카드</strong></div>
      <div className="order-row"><span>최종 결제금액</span><strong>{won.format(props.amount)}</strong></div>
      {provider === "mock" && <p className="notice">개발용 테스트 결제 모드입니다. 실제 카드 승인은 발생하지 않습니다.</p>}
      {error && <div className="error-box" role="alert">{error}</div>}
      <button className="button accent" style={{ width: "100%", marginTop: 22 }} onClick={pay} disabled={pending || seconds <= 0}>{seconds <= 0 ? "좌석 확보 시간 만료" : pending ? "결제창 여는 중…" : `${won.format(props.amount)} 결제하기`}</button>
    </div>
  );
}
