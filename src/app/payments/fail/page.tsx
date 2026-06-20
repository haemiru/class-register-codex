import Link from "next/link";

export default function PaymentFailPage() {
  return <div className="result-shell"><div className="panel"><p className="eyebrow danger">Payment failed</p><h1>결제가 완료되지 않았습니다.</h1><p className="muted">카드 정보를 확인하거나 잠시 후 다시 신청해 주세요. 승인되지 않은 좌석은 확보 시간이 지나면 자동 반환됩니다.</p><Link href="/" className="button ghost">강의 목록으로</Link></div></div>;
}
