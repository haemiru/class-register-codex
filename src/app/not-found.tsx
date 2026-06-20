import Link from "next/link";

export default function NotFound() {
  return <div className="result-shell"><div className="panel"><p className="eyebrow">404</p><h1>페이지를 찾을 수 없습니다.</h1><p className="muted">주소가 잘못되었거나 더 이상 공개되지 않은 강의입니다.</p><Link href="/" className="button accent">홈으로</Link></div></div>;
}
