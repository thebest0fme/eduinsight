"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect } from "react";

/** 초기 접속 화면: 교육부 보도자료 (서버·정적 사이트 모두에서 작동하도록 브라우저에서 이동) */
export default function Home() {
  const router = useRouter();
  useEffect(() => { router.replace("/press"); }, [router]);
  return <p className="note"><Link href="/press">교육부 보도자료로 이동</Link></p>;
}
