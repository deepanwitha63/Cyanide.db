"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Crosshair,
  Database,
  FolderKanban,
  LogOut,
  Radar,
  Shield,
} from "lucide-react";
import { useCyberOps } from "@/context/CyberOpsContext";

const NAV_TABS = [
  { href: "/projects", label: "WORKSPACE", icon: FolderKanban },
  { href: "/dashboard", label: "COMMAND CENTER", icon: Radar },
  { href: "/traps", label: "TRAP ARSENAL", icon: Crosshair },
  { href: "/logs", label: "AUDIT VAULT", icon: Database },
];

export function TopNav() {
  const pathname = usePathname();
  const router = useRouter();
  const { activeProject, isDemoMode, signOut } = useCyberOps();
  const [clock, setClock] = useState("--:--:--");

  useEffect(() => {
    const updateClock = () => {
      const now = new Date();
      setClock(
        now.toLocaleTimeString("en-GB", {
          hour12: false,
          hour: "2-digit",
          minute: "2-digit",
          second: "2-digit",
        })
      );
    };
    updateClock();
    const timer = window.setInterval(updateClock, 1000);
    return () => window.clearInterval(timer);
  }, []);

  const handleSignOut = async () => {
    await signOut();
    router.push("/login");
  };

  const isBreached = Boolean(activeProject?.is_breached);

  return (
    <header className="sticky top-0 z-40 border-b border-[#0f3d3e] bg-[#050a0c]/95">
      <div className="mx-auto flex h-14 max-w-[1920px] items-center justify-between gap-4 px-4 lg:px-6">
        {/* Left brand */}
        <Link href="/" className="flex shrink-0 items-center gap-3 group">
          <div className="flex h-8 w-8 items-center justify-center rounded-sm border border-[#0f3d3e] bg-[#081014] transition-colors group-hover:border-[#10b981]">
            <Shield className="h-4 w-4 text-[#2dd4bf]" strokeWidth={1.75} />
          </div>
          <div className="leading-tight">
            <div className="font-sans text-sm font-bold tracking-[0.14em] text-white">
              CYBEROPS DASHBOARD
            </div>
            <div className="font-mono text-[10px] tracking-[0.18em] text-[#64748b]">
              SECURITY OPERATIONS CENTER
            </div>
          </div>
        </Link>

        {/* Center slim navigation tabs */}
        <nav className="hidden items-center gap-1 md:flex" aria-label="Primary">
          {NAV_TABS.map(({ href, label, icon: Icon }) => {
            const active = pathname === href || pathname.startsWith(`${href}/`);
            return (
              <Link
                key={href}
                href={href}
                className={`flex items-center gap-1.5 rounded-sm border px-3 py-1.5 font-mono text-[11px] tracking-[0.12em] transition-colors ${
                  active
                    ? "border-[#10b981] bg-[#092620] text-[#2dd4bf]"
                    : "border-transparent text-[#64748b] hover:border-[#0f3d3e] hover:bg-[#081014] hover:text-white"
                }`}
              >
                <Icon className="h-3.5 w-3.5" strokeWidth={1.75} />
                <span>{label}</span>
              </Link>
            );
          })}
        </nav>

        {/* Right telemetry clock & status */}
        <div className="flex shrink-0 items-center gap-4">
          {activeProject && (
            <div className="hidden items-center gap-2 rounded-sm border border-[#0f3d3e] bg-[#081014] px-2.5 py-1 xl:flex">
              <span
                className={`h-1.5 w-1.5 rounded-full ${
                  isBreached
                    ? "bg-[#ef4444] animate-pulse"
                    : "bg-[#10b981]"
                }`}
              />
              <span className="max-w-[140px] truncate font-mono text-[10px] uppercase tracking-[0.1em] text-white">
                {activeProject.project_name}
              </span>
              {isDemoMode && (
                <span className="border-l border-[#0f3d3e] pl-2 font-mono text-[9px] tracking-[0.12em] text-[#f59e0b]">
                  DEMO
                </span>
              )}
            </div>
          )}

          <div className="flex items-center gap-3">
            <div className="text-right leading-none">
              <div className="font-mono text-base font-medium tabular-nums tracking-[0.12em] text-[#2dd4bf]">
                {clock}
              </div>
              <div className="mt-1 font-mono text-[9px] tracking-[0.2em] text-[#64748b]">
                SYSTEM TIME
              </div>
            </div>
            <span
              className={`h-2.5 w-2.5 rounded-full ${
                isBreached
                  ? "bg-[#ef4444] shadow-[0_0_8px_#ef4444] animate-pulse"
                  : "bg-[#10b981] shadow-[0_0_8px_#10b981]"
              }`}
              title={isBreached ? "Active breach detected" : "System nominal"}
            />
          </div>

          <button
            type="button"
            onClick={handleSignOut}
            title="Sign out"
            className="flex h-8 w-8 items-center justify-center rounded-sm border border-[#0f3d3e] bg-[#081014] text-[#64748b] transition-colors hover:border-[#ef4444] hover:text-[#ef4444]"
          >
            <LogOut className="h-3.5 w-3.5" strokeWidth={1.75} />
          </button>
        </div>
      </div>

      {/* Mobile tab strip */}
      <nav className="flex items-center gap-1 overflow-x-auto border-t border-[#0f3d3e] px-3 py-1.5 md:hidden">
        {NAV_TABS.map(({ href, label, icon: Icon }) => {
          const active = pathname === href || pathname.startsWith(`${href}/`);
          return (
            <Link
              key={href}
              href={href}
              className={`flex shrink-0 items-center gap-1.5 rounded-sm border px-2.5 py-1 font-mono text-[10px] tracking-[0.1em] ${
                active
                  ? "border-[#10b981] bg-[#092620] text-[#2dd4bf]"
                  : "border-transparent text-[#64748b]"
              }`}
            >
              <Icon className="h-3 w-3" />
              <span>{label}</span>
            </Link>
          );
        })}
      </nav>
    </header>
  );
}
