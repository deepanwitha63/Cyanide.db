"use client";

import React, { useEffect } from "react";
import { useRouter } from "next/navigation";
import { Loader2 } from "lucide-react";
import { useCyberOps } from "@/context/CyberOpsContext";

export function AuthGuard({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const { hydrated, userId } = useCyberOps();

  useEffect(() => {
    if (hydrated && !userId) {
      router.replace("/login");
    }
  }, [hydrated, userId, router]);

  if (!hydrated || !userId) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#050a0c] font-mono text-xs tracking-[0.16em] text-[#2dd4bf]">
        <Loader2 className="mr-2 h-4 w-4 animate-spin" />
        AUTHENTICATING SESSION...
      </div>
    );
  }

  return <>{children}</>;
}
