"use client";

import { useState } from "react";
import { signIn } from "next-auth/react";
import { useRouter } from "next/navigation";

export function LoginForm() {
  const router = useRouter();
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);
  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault(); setPending(true); setError("");
    const form = new FormData(event.currentTarget);
    const result = await signIn("credentials", {
      email: form.get("email"), password: form.get("password"), redirect: false,
    });
    if (result?.error) { setError("이메일 또는 비밀번호를 확인해 주세요."); setPending(false); return; }
    router.push("/admin"); router.refresh();
  }
  return <form className="form" onSubmit={submit}>
    <div className="field"><label htmlFor="email">관리자 이메일</label><input id="email" name="email" type="email" autoComplete="username" required /></div>
    <div className="field"><label htmlFor="password">비밀번호</label><input id="password" name="password" type="password" autoComplete="current-password" required /></div>
    {error && <div className="error-box" role="alert">{error}</div>}
    <button className="button accent" disabled={pending}>{pending ? "확인 중…" : "관리자 로그인"}</button>
  </form>;
}
