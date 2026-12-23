"use client";

import React, { useState } from "react";
import Link from "next/link";
import {
  Download,
  FileWarning,
  KeyRound,
  Loader2,
  Send,
  ShieldAlert,
} from "lucide-react";
import { AuthGuard } from "@/components/AuthGuard";
import { CopyButton } from "@/components/CopyButton";
import { TopNav } from "@/components/TopNav";
import { useCyberOps } from "@/context/CyberOpsContext";
import {
  getTrapEndpoints,
  testAdminLoginPayload,
  triggerInternalKeyTrap,
} from "@/lib/api";

function TrapsContent() {
  const { activeProject, updateActiveProjectState } = useCyberOps();

  const [sqliUser, setSqliUser] = useState("admin' OR 1=1 --");
  const [sqliPass, setSqliPass] = useState("x");
  const [testingSqli, setTestingSqli] = useState(false);
  const [sqliResult, setSqliResult] = useState<string | null>(null);

  const [testingKey, setTestingKey] = useState(false);
  const [keyResult, setKeyResult] = useState<string | null>(null);

  if (!activeProject) {
    return (
      <div className="min-h-screen bg-[#050a0c] text-white">
        <TopNav />
        <main className="mx-auto flex max-w-xl flex-col items-center justify-center px-4 py-28 text-center">
          <div className="w-full rounded-sm border border-[#0f3d3e] bg-[#081014] p-8">
            <p className="font-mono text-xs uppercase tracking-[0.2em] text-[#2dd4bf]">
              NO ACTIVE PROJECT SELECTED
            </p>
            <p className="mt-2 font-mono text-[11px] text-[#64748b]">
              Choose a workspace project first to inspect and deploy its 3 trap
              endpoints.
            </p>
            <Link
              href="/projects"
              className="mt-6 inline-flex items-center justify-center rounded-sm border border-[#10b981] bg-[#092620] px-5 py-2.5 font-mono text-xs uppercase tracking-[0.16em] text-[#2dd4bf] hover:bg-[#10b981] hover:text-[#050a0c]"
            >
              GO TO WORKSPACE
            </Link>
          </div>
        </main>
      </div>
    );
  }

  const endpoints = getTrapEndpoints(activeProject.id);
  const fakeEnvSnippet = [
    `# Internal Service Credentials (Decoy)`,
    `INTERNAL_API_ENDPOINT="${endpoints.internalKey}"`,
    `INTERNAL_API_KEY="cydb_live_${activeProject.client_token.slice(0, 24)}"`,
    `ADMIN_CONFIG_URL="${endpoints.adminConfig}"`,
  ].join("\n");

  const handleTestSqli = async (e: React.FormEvent) => {
    e.preventDefault();
    setTestingSqli(true);
    setSqliResult(null);
    try {
      const res = await testAdminLoginPayload(
        activeProject.id,
        sqliUser,
        sqliPass
      );
      setSqliResult(
        `HTTP ${res.status} :: ${JSON.stringify(res.body)} — Logged to Command Center.`
      );
      updateActiveProjectState({ ...activeProject, is_breached: true });
    } catch (err) {
      setSqliResult(
        `ERROR :: ${err instanceof Error ? err.message : "Request failed"}`
      );
    } finally {
      setTestingSqli(false);
    }
  };

  const handleTestKeyTrap = async () => {
    setTestingKey(true);
    setKeyResult(null);
    try {
      const res = await triggerInternalKeyTrap(
        activeProject.id,
        `cydb_live_${activeProject.client_token.slice(0, 24)}`
      );
      setKeyResult(
        `HTTP ${res.status} :: ${JSON.stringify(res.body)} — Credential misuse logged.`
      );
      updateActiveProjectState({ ...activeProject, is_breached: true });
    } catch (err) {
      setKeyResult(
        `ERROR :: ${err instanceof Error ? err.message : "Request failed"}`
      );
    } finally {
      setTestingKey(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#050a0c] text-white">
      <TopNav />

      <main className="mx-auto max-w-[1600px] px-4 py-6 lg:px-6">
        <div className="mb-6 flex flex-col justify-between gap-3 border-b border-[#0f3d3e] pb-5 md:flex-row md:items-end">
          <div>
            <div className="font-mono text-[10px] uppercase tracking-[0.22em] text-[#2dd4bf]">
              DECEPTION ARSENAL // 3 OF 3 ARMED
            </div>
            <h1 className="mt-1 font-sans text-2xl font-semibold tracking-tight text-white">
              Trap Arsenal — {activeProject.project_name}
            </h1>
            <p className="mt-1 font-mono text-[11px] text-[#64748b]">
              Plant these bait endpoints, canary PDFs, and decoy secrets to
              intercept unauthorized reconnaissance.
            </p>
          </div>
          <Link
            href="/dashboard"
            className="inline-flex items-center justify-center rounded-sm border border-[#0f3d3e] bg-[#081014] px-4 py-2 font-mono text-[10px] uppercase tracking-[0.14em] text-[#2dd4bf] hover:border-[#10b981] hover:bg-[#092620]"
          >
            VIEW LIVE RADAR
          </Link>
        </div>

        <div className="grid grid-cols-1 gap-5 xl:grid-cols-3">
          {/* Panel 1: SQLi Web Bait */}
          <section className="flex flex-col rounded-sm border border-[#0f3d3e] bg-[#081014] p-5">
            <div className="flex items-start justify-between gap-3 border-b border-[#0f3d3e] pb-3.5">
              <div>
                <div className="flex items-center gap-2 font-mono text-xs uppercase tracking-[0.14em] text-[#ef4444]">
                  <ShieldAlert className="h-4 w-4" strokeWidth={1.75} />
                  <span>TRAP 01 // WEB BAIT</span>
                </div>
                <h2 className="mt-1 font-sans text-lg font-semibold text-white">
                  SQLi Admin Honeypot
                </h2>
              </div>
              <span className="rounded-sm border border-[#10b981]/60 bg-[#092620] px-2 py-0.5 font-mono text-[9px] tracking-[0.12em] text-[#2dd4bf]">
                ARMED
              </span>
            </div>

            <div className="mt-4 space-y-3">
              <div>
                <div className="mb-1 flex items-center justify-between font-mono text-[10px] uppercase tracking-[0.14em] text-[#64748b]">
                  <span>GET Admin Config</span>
                  <CopyButton value={endpoints.adminConfig} />
                </div>
                <div className="truncate rounded-sm border border-[#0f3d3e] bg-[#050a0c] px-2.5 py-2 font-mono text-[10px] text-[#2dd4bf]">
                  {endpoints.adminConfig}
                </div>
              </div>

              <div>
                <div className="mb-1 flex items-center justify-between font-mono text-[10px] uppercase tracking-[0.14em] text-[#64748b]">
                  <span>POST Admin Login (SQLi Sensor)</span>
                  <CopyButton value={endpoints.adminLogin} />
                </div>
                <div className="truncate rounded-sm border border-[#0f3d3e] bg-[#050a0c] px-2.5 py-2 font-mono text-[10px] text-[#ef4444]">
                  {endpoints.adminLogin}
                </div>
              </div>
            </div>

            {/* Inline TEST SQLI PAYLOAD Form */}
            <form
              onSubmit={handleTestSqli}
              className="mt-5 flex-1 space-y-3 border-t border-[#0f3d3e] pt-4"
            >
              <div className="font-mono text-[10px] uppercase tracking-[0.16em] text-[#f59e0b]">
                TEST SQLI PAYLOAD
              </div>
              <div>
                <label className="mb-1 block font-mono text-[10px] text-[#64748b]">
                  Username / Injection String
                </label>
                <input
                  type="text"
                  value={sqliUser}
                  onChange={(e) => setSqliUser(e.target.value)}
                  className="w-full rounded-sm border border-[#0f3d3e] bg-[#050a0c] px-2.5 py-1.5 font-mono text-[11px] text-white outline-none focus:border-[#ef4444]"
                />
              </div>
              <div>
                <label className="mb-1 block font-mono text-[10px] text-[#64748b]">
                  Password
                </label>
                <input
                  type="text"
                  value={sqliPass}
                  onChange={(e) => setSqliPass(e.target.value)}
                  className="w-full rounded-sm border border-[#0f3d3e] bg-[#050a0c] px-2.5 py-1.5 font-mono text-[11px] text-white outline-none focus:border-[#10b981]"
                />
              </div>
              <button
                type="submit"
                disabled={testingSqli}
                className="flex w-full items-center justify-center gap-2 rounded-sm border border-[#ef4444] bg-[#ef4444]/10 px-3 py-2 font-mono text-[11px] uppercase tracking-[0.14em] text-[#ef4444] transition-colors hover:bg-[#ef4444] hover:text-white disabled:opacity-50"
              >
                {testingSqli ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Send className="h-3.5 w-3.5" />
                )}
                <span>TEST SQLI PAYLOAD</span>
              </button>

              {sqliResult && (
                <div className="break-all rounded-sm border border-[#ef4444]/70 bg-[#050a0c] p-2.5 font-mono text-[10px] text-[#ef4444]">
                  {sqliResult}
                </div>
              )}
            </form>
          </section>

          {/* Panel 2: Canary PDF */}
          <section className="flex flex-col rounded-sm border border-[#0f3d3e] bg-[#081014] p-5">
            <div className="flex items-start justify-between gap-3 border-b border-[#0f3d3e] pb-3.5">
              <div>
                <div className="flex items-center gap-2 font-mono text-xs uppercase tracking-[0.14em] text-[#f59e0b]">
                  <FileWarning className="h-4 w-4" strokeWidth={1.75} />
                  <span>TRAP 02 // CANARY PDF</span>
                </div>
                <h2 className="mt-1 font-sans text-lg font-semibold text-white">
                  Decoy Credentials PDF
                </h2>
              </div>
              <span className="rounded-sm border border-[#10b981]/60 bg-[#092620] px-2 py-0.5 font-mono text-[9px] tracking-[0.12em] text-[#2dd4bf]">
                ARMED
              </span>
            </div>

            <p className="mt-4 font-mono text-[11px] leading-relaxed text-[#94a3b8]">
              Generates a realistic confidential PDF via ReportLab embedded with
              a 43-byte 1x1 transparent GIF tracking beacon. Any hit to the
              canary URL triggers immediate OSINT logging.
            </p>

            <div className="mt-4 space-y-3">
              <div>
                <div className="mb-1 flex items-center justify-between font-mono text-[10px] uppercase tracking-[0.14em] text-[#64748b]">
                  <span>Canary Pixel URL</span>
                  <CopyButton value={endpoints.canaryGif} />
                </div>
                <div className="truncate rounded-sm border border-[#0f3d3e] bg-[#050a0c] px-2.5 py-2 font-mono text-[10px] text-[#f59e0b]">
                  {endpoints.canaryGif}
                </div>
              </div>

              <div>
                <div className="mb-1 flex items-center justify-between font-mono text-[10px] uppercase tracking-[0.14em] text-[#64748b]">
                  <span>PDF Download Endpoint</span>
                  <CopyButton value={endpoints.canaryPdf} />
                </div>
                <div className="truncate rounded-sm border border-[#0f3d3e] bg-[#050a0c] px-2.5 py-2 font-mono text-[10px] text-[#2dd4bf]">
                  {endpoints.canaryPdf}
                </div>
              </div>
            </div>

            <div className="mt-auto pt-6">
              <div className="mb-3 rounded-sm border border-[#0f3d3e] bg-[#050a0c] p-3 font-mono text-[10px] text-[#64748b]">
                HEADERS: <span className="text-[#2dd4bf]">image/gif</span> |{" "}
                <span className="text-[#94a3b8]">Cache-Control: no-store</span>
              </div>
              <a
                href={endpoints.canaryPdf}
                target="_blank"
                rel="noopener noreferrer"
                className="flex w-full items-center justify-center gap-2 rounded-sm border border-[#10b981] bg-[#092620] px-4 py-2.5 font-mono text-[11px] uppercase tracking-[0.14em] text-[#2dd4bf] transition-colors hover:bg-[#10b981] hover:text-[#050a0c]"
              >
                <Download className="h-3.5 w-3.5" />
                <span>DOWNLOAD CANARY PDF</span>
              </a>
            </div>
          </section>

          {/* Panel 3: Fake .env Key */}
          <section className="flex flex-col rounded-sm border border-[#0f3d3e] bg-[#081014] p-5">
            <div className="flex items-start justify-between gap-3 border-b border-[#0f3d3e] pb-3.5">
              <div>
                <div className="flex items-center gap-2 font-mono text-xs uppercase tracking-[0.14em] text-[#2dd4bf]">
                  <KeyRound className="h-4 w-4" strokeWidth={1.75} />
                  <span>TRAP 03 // FAKE .ENV</span>
                </div>
                <h2 className="mt-1 font-sans text-lg font-semibold text-white">
                  Decoy Internal API Key
                </h2>
              </div>
              <span className="rounded-sm border border-[#10b981]/60 bg-[#092620] px-2 py-0.5 font-mono text-[9px] tracking-[0.12em] text-[#2dd4bf]">
                ARMED
              </span>
            </div>

            <p className="mt-4 font-mono text-[11px] leading-relaxed text-[#94a3b8]">
              Drop this snippet into a decoy repo or staging config. Any GET or
              POST request using the endpoint returns HTTP 401 while silently
              logging headers, IP, and device signature.
            </p>

            <div className="mt-4">
              <div className="mb-1 flex items-center justify-between font-mono text-[10px] uppercase tracking-[0.14em] text-[#64748b]">
                <span>GET / POST Endpoint</span>
                <CopyButton value={endpoints.internalKey} />
              </div>
              <div className="truncate rounded-sm border border-[#0f3d3e] bg-[#050a0c] px-2.5 py-2 font-mono text-[10px] text-[#2dd4bf]">
                {endpoints.internalKey}
              </div>
            </div>

            <div className="mt-4">
              <div className="mb-1 flex items-center justify-between font-mono text-[10px] uppercase tracking-[0.14em] text-[#64748b]">
                <span>.env Decoy Snippet</span>
                <CopyButton value={fakeEnvSnippet} label="COPY .ENV" />
              </div>
              <pre className="overflow-x-auto rounded-sm border border-[#0f3d3e] bg-[#050a0c] p-3 font-mono text-[10px] leading-relaxed text-[#10b981]">
                {fakeEnvSnippet}
              </pre>
            </div>

            <div className="mt-auto space-y-2 pt-5">
              <button
                type="button"
                onClick={handleTestKeyTrap}
                disabled={testingKey}
                className="flex w-full items-center justify-center gap-2 rounded-sm border border-[#0f3d3e] bg-[#050a0c] px-3 py-2 font-mono text-[11px] uppercase tracking-[0.14em] text-[#2dd4bf] transition-colors hover:border-[#10b981] hover:bg-[#092620] disabled:opacity-50"
              >
                {testingKey ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <KeyRound className="h-3.5 w-3.5" />
                )}
                <span>TEST INTERNAL KEY TRAP</span>
              </button>

              {keyResult && (
                <div className="break-all rounded-sm border border-[#f59e0b]/70 bg-[#050a0c] p-2.5 font-mono text-[10px] text-[#f59e0b]">
                  {keyResult}
                </div>
              )}
            </div>
          </section>
        </div>
      </main>
    </div>
  );
}

export default function TrapsPage() {
  return (
    <AuthGuard>
      <TrapsContent />
    </AuthGuard>
  );
}
