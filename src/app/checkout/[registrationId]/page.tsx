import { notFound } from "next/navigation";
import { dateTime, won } from "@/lib/format";
import { getRegistrationByToken } from "@/server/registration/registration-service";
import { CheckoutWidget } from "@/components/registration/checkout-widget";

export const dynamic = "force-dynamic";

export default async function CheckoutPage({ params, searchParams }: { params: Promise<{ registrationId: string }>; searchParams: Promise<{ token?: string }> }) {
  const { registrationId } = await params;
  const { token = "" } = await searchParams;
  let registration;
  try { registration = await getRegistrationByToken(registrationId, token); } catch { notFound(); }
  return (
    <div className="checkout-shell">
      <div className="admin-head"><div><p className="eyebrow">Checkout</p><h1>신청 내용을<br />확인해 주세요.</h1></div></div>
      <div className="checkout-grid">
        <section className="panel">
          <h2>{registration.lecture.topic}</h2>
          <div className="order-row"><span>일시</span><strong>{dateTime.format(registration.lecture.startsAt)}</strong></div>
          <div className="order-row"><span>장소</span><strong>{registration.lecture.venue}</strong></div>
          <div className="order-row"><span>신청자</span><strong>{registration.participantName}</strong></div>
          <div className="order-row"><span>참가비</span><strong>{won.format(registration.priceSnapshot)}</strong></div>
          <p className="muted">결제 승인 후 신청이 최종 확정됩니다. 창을 닫거나 시간이 만료되면 좌석이 자동 반환됩니다.</p>
        </section>
        <CheckoutWidget registrationId={registration.id} token={token} orderId={registration.orderId} orderName={registration.lecture.topic} amount={registration.priceSnapshot} customerName={registration.participantName} customerEmail={registration.participantEmail} holdExpiresAt={registration.holdExpiresAt.toISOString()} />
      </div>
    </div>
  );
}
