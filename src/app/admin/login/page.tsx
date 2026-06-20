import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { LoginForm } from "@/components/admin/login-form";

export default async function AdminLoginPage() {
  if ((await auth())?.user) redirect("/admin");
  return <div className="admin-shell"><div className="panel login-card"><p className="eyebrow">Admin access</p><h1>운영자 로그인</h1><p className="muted">강의와 신청 현황을 관리합니다.</p><LoginForm /></div></div>;
}
