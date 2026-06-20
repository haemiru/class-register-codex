"use client";

import type { LectureStatus } from "@prisma/client";
import { useState } from "react";
import { useRouter } from "next/navigation";

const actions: Partial<Record<LectureStatus, { key: string; label: string }[]>> = {
  DRAFT: [{ key: "publish", label: "강의 공개" }, { key: "cancel", label: "취소 처리" }],
  PUBLISHED: [{ key: "unpublish", label: "비공개" }, { key: "close", label: "신청 마감" }, { key: "cancel", label: "강의 취소" }],
  CLOSED: [{ key: "cancel", label: "강의 취소" }],
};

export function LectureActions({ lectureId, status }: { lectureId: string; status: LectureStatus }) {
  const router = useRouter(); const [pending, setPending] = useState(""); const [error, setError] = useState("");
  async function run(key: string) {
    if ((key === "cancel" || key === "close") && !window.confirm("이 상태로 변경하시겠습니까?")) return;
    setPending(key); setError("");
    const response = await fetch(`/api/admin/lectures/${lectureId}/${key}`, { method: "POST" });
    const result = await response.json();
    if (!response.ok) { setError(result.error?.message ?? "상태를 변경하지 못했습니다."); setPending(""); return; }
    router.refresh();
  }
  return <div><div className="actions">{(actions[status] ?? []).map((action) => <button key={action.key} className={`button small ${action.key === "publish" ? "accent" : "ghost"}`} disabled={Boolean(pending)} onClick={() => run(action.key)}>{pending === action.key ? "처리 중…" : action.label}</button>)}</div>{error && <p className="danger">{error}</p>}</div>;
}
