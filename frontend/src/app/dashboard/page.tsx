"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  Crosshair,
  Globe,
  Loader2,
  RotateCcw,
  Terminal,
  Zap,
} from "lucide-react";
import { AuthGuard } from "@/components/AuthGuard";
import { ThreatRadarMap } from "@/components/ThreatRadarMap";
import { TopNav } from "@/components/TopNav";
import { useCyberOps } from "@/context/CyberOpsContext";
import {
  classifyLogLevel,
  fetchProjectLogs,
  formatUtcTime,
  resetProjectAlert,
  simulateBreach,
} from "@/lib/api";
import type { HackerLog } from "@/lib/types";

function CommandCenterContent() {
  const { activeProject, updateActiveProjectState } = useCyberOps();

  const [logs, setLogs] = useState<HackerLog[]>([]);
  const [selectedLog, setSelectedLog] = useState<HackerLog | null>(null);
  const [loading, setLoading] = useState(false);
  const [simulating, setSimulating] = useState(false);
  const [resetting, setResetting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [lastSync, setLastSync] = useState<string>("--:--:--");

  const loadLogs = useCallback(async () => {
    if (!activeProject) return;
    try {
      const res = await fetchProjectLogs(activeProject.id, 100);
      const nextLogs = res.logs ?? [];
      setLogs(nextLogs);
      setLastSync(
        new Date().toLocaleTimeString("en-GB", {
          hour12: false,
          hour: "2-digit",
          minute: "2-digit",
          second: "2-digit",
        })
      );
      setError(null);
      setSelectedLog((prev) => {
        if (!prev) return null;
        return nextLogs.find((l) => l.id === prev.id) ?? prev;
      });
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to stream system logs."
      );
    }
  }, [activeProject]);

  // Initial load + 5s auto-refresh polling
  useEffect(() => {
    if (!activeProject) return;
    setLoading(true);
    void loadLogs().finally(() => setLoading(false));

    const timer = window.setInterval(() => {
      void loadLogs();
    }, 5000);
    return () => window.clearInterval(timer);
  }, [activeProject, loadLogs]);

  const handleSimulate = async () => {
    if (!activeProject || simulating) return;
    setSimulating(true);
    setError(null);
    try {
      const res = await simulateBreach(activeProject.id);
      if (res.log) {
        setLogs((prev) => [
          res.log,
          ...prev.filter((item) => item.id !== res.log.id),
        ]);
        setSelectedLog(res.log);
      }
      updateActiveProjectState({ ...activeProject, is_breached: true });
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to simulate breach."
      );
    } finally {
      setSimulating(false);
    }
  };

  const handleReset = async () => {
    if (!activeProject || resetting) return;
    setResetting(true);
    setError(null);
    try {
      const res = await resetProjectAlert(activeProject.id);
      updateActiveProjectState(
        res.project ?? { ...activeProject, is_breached: false }
      );
      setSelectedLog(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to reset alert.");
    } finally {
      setResetting(false);
    }
  };

  const targetLocked = Boolean(selectedLog);
  const targetIsSqli = Boolean(selectedLog?.is_sqli);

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
              Select or deploy a project in the Workspace Hub to activate the
              Threat Command Center.
            </p>
            <Link
              href="/projects"
              className="mt-6 inline-flex items-center justify-center rounded-sm border border-[#10b981] bg-[#092620] px-5 py-2.5 font-mono text-xs uppercase tracking-[0.16em] text-[#2dd4bf] transition-colors hover:bg-[#10b981] hover:text-[#050a0c]"
            >
              GO TO WORKSPACE
            </Link>
          </div>
        </main>
      </div>
    );
  }

  return (
    <div className="flex min-h-screen flex-col bg-[#050a0c] text-white">
      <TopNav />

      <main className="mx-auto flex w-full max-w-[1920px] flex-1 flex-col gap-3 px-4 py-4 lg:px-6">
        {error && (
          <div className="flex items-center gap-2 rounded-sm border border-[#ef4444]/80 bg-[#ef4444]/10 px-3 py-2 font-mono text-[11px] text-[#ef4444]">
            <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {/* 3-Column CyberOps Tactical Grid */}
        <div className="grid flex-1 grid-cols-1 gap-3 lg:min-h-[calc(100vh-148px)] lg:grid-cols-12">
          {/* LEFT COLUMN: >_ SYSTEM LOGS */}
          <section className="flex min-h-[340px] flex-col rounded-sm border border-[#0f3d3e] bg-[#081014] lg:col-span-3 lg:max-h-[calc(100vh-148px)]">
            <div className="flex items-center justify-between border-b border-[#0f3d3e] px-3.5 py-2.5">
              <div className="flex items-center gap-2 font-mono text-xs font-medium uppercase tracking-[0.14em] text-[#2dd4bf]">
                <Terminal className="h-3.5 w-3.5" strokeWidth={1.75} />
                <span>&gt;_ SYSTEM LOGS</span>
              </div>
              <span className="font-mono text-[9px] tabular-nums tracking-[0.12em] text-[#64748b]">
                5S {lastSync}
              </span>
            </div>

            <div className="flex-1 overflow-y-auto p-3 font-mono text-[11px] leading-relaxed">
              {loading && logs.length === 0 ? (
                <div className="flex items-center gap-2 text-[#64748b]">
                  <Loader2 className="h-3.5 w-3.5 animate-spin text-[#2dd4bf]" />
                  <span>Establishing telemetry stream...</span>
                </div>
              ) : logs.length === 0 ? (
                <div className="space-y-2 text-[#64748b]">
                  <div>
                    <span className="text-[#2dd4bf]">[INFO]</span> Sensor grid
                    online for {activeProject.project_name}
                  </div>
                  <div>
                    <span className="text-[#2dd4bf]">[INFO]</span> 3/3 traps
                    armed (web_bait, canary_pdf, fake_env)
                  </div>
                  <div>
                    <span className="text-[#2dd4bf]">[INFO]</span> Awaiting
                    inbound adversary probes...
                  </div>
                </div>
              ) : (
                <div className="space-y-2.5">
                  {logs.map((log) => {
                    const level = classifyLogLevel(log);
                    const isSelected = selectedLog?.id === log.id;
                    const tagClass =
                      level === "BREACH"
                        ? "text-[#ef4444]"
                        : level === "WARN"
                        ? "text-[#f59e0b]"
                        : "text-[#2dd4bf]";

                    return (
                      <button
                        key={log.id}
                        type="button"
                        onClick={() => setSelectedLog(log)}
                        className={`block w-full rounded-sm border px-2.5 py-2 text-left transition-colors ${
                          isSelected
                            ? level === "BREACH"
                              ? "border-[#ef4444] bg-[#ef4444]/10"
                              : "border-[#10b981] bg-[#092620]"
                            : "border-transparent hover:border-[#0f3d3e] hover:bg-[#050a0c]"
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2 text-[10px]">
                          <span className={`font-semibold ${tagClass}`}>
                            [{level}]
                          </span>
                          <span className="tabular-nums text-[#475569]">
                            {formatUtcTime(log.created_at)}
                          </span>
                        </div>
                        <div className="mt-1 text-[11px] text-[#cbd5e1]">
                          {log.is_sqli
                            ? `SQLi detected from ${log.ip_address}`
                            : `${log.trap_type} triggered by ${log.ip_address}`}
                        </div>
                        <div className="mt-0.5 truncate text-[10px] text-[#64748b]">
                          {log.city}, {log.country} :: {log.endpoint}
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          </section>

          {/* CENTER COLUMN: GLOBAL THREAT RADAR */}
          <section className="flex min-h-[420px] flex-col rounded-sm border border-[#0f3d3e] bg-[#081014] lg:col-span-6 lg:max-h-[calc(100vh-148px)]">
            <div className="flex items-center justify-between border-b border-[#0f3d3e] px-3.5 py-2.5">
              <div className="flex items-center gap-2 font-mono text-xs font-medium uppercase tracking-[0.14em] text-[#2dd4bf]">
                <Globe className="h-3.5 w-3.5" strokeWidth={1.75} />
                <span>GLOBAL THREAT RADAR</span>
              </div>
              <div className="flex items-center gap-2 font-mono text-[10px] uppercase tracking-[0.12em]">
                <span
                  className={`h-1.5 w-1.5 rounded-full ${
                    activeProject.is_breached
                      ? "bg-[#ef4444] animate-pulse"
                      : "bg-[#10b981]"
                  }`}
                />
                <span
                  className={
                    activeProject.is_breached
                      ? "text-[#ef4444]"
                      : "text-[#10b981]"
                  }
                >
                  {activeProject.is_breached ? "BREACH ACTIVE" : "PERIMETER CLEAR"}
                </span>
              </div>
            </div>

            <div className="relative flex-1 overflow-hidden">
              <ThreatRadarMap
                logs={logs}
                selectedLog={selectedLog}
                onSelectLog={setSelectedLog}
              />
            </div>
          </section>

          {/* RIGHT COLUMN: TARGET PROFILER */}
          <section className="flex flex-col rounded-sm border border-[#0f3d3e] bg-[#081014] lg:col-span-3 lg:max-h-[calc(100vh-148px)]">
            <div className="flex items-center justify-between border-b border-[#0f3d3e] px-3.5 py-2.5">
              <div className="flex items-center gap-2 font-mono text-xs font-medium uppercase tracking-[0.14em] text-[#2dd4bf]">
                <Crosshair className="h-3.5 w-3.5" strokeWidth={1.75} />
                <span>TARGET PROFILER</span>
              </div>
              {selectedLog && (
                <button
                  type="button"
                  onClick={() => setSelectedLog(null)}
                  className="font-mono text-[9px] uppercase tracking-[0.12em] text-[#64748b] hover:text-white"
                >
                  CLEAR
                </button>
              )}
            </div>

            <div className="flex flex-1 flex-col gap-3 overflow-y-auto p-3.5">
              {/* IP ADDRESS */}
              <div>
                <div className="mb-1 font-mono text-[10px] uppercase tracking-[0.16em] text-[#64748b]">
                  IP ADDRESS
                </div>
                <div
                  className={`rounded-sm border bg-[#050a0c] px-3 py-2.5 font-mono text-sm tabular-nums tracking-[0.08em] ${
                    targetLocked
                      ? targetIsSqli
                        ? "border-[#ef4444] text-[#ef4444]"
                        : "border-[#10b981] text-[#2dd4bf]"
                      : "border-[#0f3d3e] text-[#64748b]"
                  }`}
                >
                  {selectedLog ? selectedLog.ip_address : "---.---.---.---"}
                </div>
              </div>

              {/* LOCATION */}
              <div>
                <div className="mb-1 font-mono text-[10px] uppercase tracking-[0.16em] text-[#64748b]">
                  LOCATION
                </div>
                <div className="rounded-sm border border-[#0f3d3e] bg-[#050a0c] px-3 py-2.5 font-mono text-xs text-white">
                  {selectedLog ? (
                    <>
                      <div>
                        {selectedLog.city || "Unknown"},{" "}
                        {selectedLog.country || "Unknown"}
                      </div>
                      <div className="mt-1 text-[10px] tabular-nums text-[#64748b]">
                        LAT {Number(selectedLog.lat).toFixed(4)} / LON{" "}
                        {Number(selectedLog.lon).toFixed(4)}
                      </div>
                    </>
                  ) : (
                    <span className="text-[#64748b]">Unknown</span>
                  )}
                </div>
              </div>

              {/* ISP / DEVICE */}
              <div>
                <div className="mb-1 font-mono text-[10px] uppercase tracking-[0.16em] text-[#64748b]">
                  ISP / DEVICE
                </div>
                <div className="rounded-sm border border-[#0f3d3e] bg-[#050a0c] px-3 py-2.5 font-mono text-xs">
                  {selectedLog ? (
                    <>
                      <div className="truncate text-[#2dd4bf]">
                        {selectedLog.isp || "Unknown ISP"}
                      </div>
                      <div className="mt-1 truncate text-[10px] text-[#94a3b8]">
                        {selectedLog.device_signature || "Unknown/Unknown"}
                      </div>
                    </>
                  ) : (
                    <span className="text-[#64748b]">No fingerprint</span>
                  )}
                </div>
              </div>

              {/* PAYLOAD */}
              <div className="flex flex-1 flex-col">
                <div className="mb-1 flex items-center justify-between font-mono text-[10px] uppercase tracking-[0.16em] text-[#64748b]">
                  <span>PAYLOAD</span>
                  {selectedLog && (
                    <span
                      className={
                        selectedLog.is_sqli
                          ? "text-[#ef4444]"
                          : "text-[#f59e0b]"
                      }
                    >
                      {selectedLog.is_sqli
                        ? "CRITICAL: SQLI"
                        : selectedLog.trap_type.toUpperCase()}
                    </span>
                  )}
                </div>
                <div className="flex-1 break-all rounded-sm border border-[#0f3d3e] bg-[#050a0c] px-3 py-2.5 font-mono text-[11px] leading-relaxed text-[#cbd5e1]">
                  {selectedLog ? (
                    selectedLog.payload_captured || "Empty payload body"
                  ) : (
                    <span className="text-[#64748b]">No payload detected</span>
                  )}
                </div>
              </div>

              {/* Bottom target status indicator */}
              <div
                className={`mt-auto flex items-center gap-2 rounded-sm border px-3 py-2 font-mono text-[10px] uppercase tracking-[0.16em] ${
                  targetLocked
                    ? targetIsSqli
                      ? "border-[#ef4444] bg-[#ef4444]/10 text-[#ef4444]"
                      : "border-[#10b981] bg-[#092620] text-[#2dd4bf]"
                    : "border-[#0f3d3e] bg-[#050a0c] text-[#64748b]"
                }`}
              >
                <span
                  className={`h-2 w-2 rounded-full ${
                    targetLocked
                      ? targetIsSqli
                        ? "bg-[#ef4444] animate-pulse"
                        : "bg-[#10b981]"
                      : "bg-[#475569]"
                  }`}
                />
                <span>
                  {targetLocked
                    ? "TARGET LOCKED"
                    : "AWAITING TARGET ACQUISITION"}
                </span>
              </div>
            </div>
          </section>
        </div>

        {/* Bottom Center Action Bar */}
        <div className="flex flex-wrap items-center justify-center gap-3 pb-1 pt-1">
          <button
            type="button"
            onClick={handleSimulate}
            disabled={simulating}
            className="inline-flex items-center gap-2 rounded-sm border border-[#10b981] bg-[#081014] px-5 py-2 font-mono text-xs uppercase tracking-[0.18em] text-[#2dd4bf] transition-colors hover:bg-[#092620] hover:text-white disabled:cursor-not-allowed disabled:opacity-50"
          >
            {simulating ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Zap className="h-3.5 w-3.5" />
            )}
            <span>DEMO BREACH</span>
          </button>

          <button
            type="button"
            onClick={handleReset}
            disabled={resetting}
            className="inline-flex items-center gap-2 rounded-sm border border-[#0f3d3e] bg-[#081014] px-5 py-2 font-mono text-xs uppercase tracking-[0.18em] text-[#94a3b8] transition-colors hover:border-[#f59e0b] hover:text-[#f59e0b] disabled:cursor-not-allowed disabled:opacity-50"
          >
            {resetting ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <RotateCcw className="h-3.5 w-3.5" />
            )}
            <span>RESET ALERT</span>
          </button>
        </div>
      </main>
    </div>
  );
}

export default function DashboardPage() {
  return (
    <AuthGuard>
      <CommandCenterContent />
    </AuthGuard>
  );
}
