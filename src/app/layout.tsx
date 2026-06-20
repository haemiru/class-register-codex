import type { Metadata } from "next";
import Link from "next/link";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "Class Note | 깊이 있는 배움", template: "%s | Class Note" },
  description: "엄선된 오프라인 강의를 발견하고 안전하게 신청하세요.",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="ko">
      <body>
        <header className="site-header">
          <Link href="/" className="brand" aria-label="Class Note 홈">
            <span className="brand-mark">C</span>
            <span>CLASS NOTE</span>
          </Link>
          <nav className="site-nav" aria-label="주 메뉴">
            <Link href="/#lectures">강의 찾기</Link>
            <Link href="/admin">관리자</Link>
          </nav>
        </header>
        <main>{children}</main>
        <footer className="site-footer">
          <div>
            <p className="eyebrow">CLASS NOTE</p>
            <p className="footer-line">좋은 배움은 오래 남습니다.</p>
          </div>
          <p>결제 정보는 카드사를 통해 안전하게 처리됩니다.</p>
        </footer>
      </body>
    </html>
  );
}
