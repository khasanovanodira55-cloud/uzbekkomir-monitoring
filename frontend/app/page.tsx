"use client";
import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { getAccess } from "@/lib/auth";

export default function Index() {
  const router = useRouter();
  useEffect(() => {
    router.replace(getAccess() ? "/dashboard" : "/login");
  }, [router]);
  return (
    <div className="flex h-screen items-center justify-center text-ink-muted">
      Yuklanmoqda…
    </div>
  );
}
