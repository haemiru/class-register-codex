import { Suspense } from "react";
import { PaymentResult } from "@/components/registration/payment-result";

export default function PaymentSuccessPage() {
  return <div className="result-shell"><Suspense fallback={<div className="panel">결제 정보를 불러오는 중…</div>}><PaymentResult /></Suspense></div>;
}
