"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  Download,
  Loader2,
  RefreshCw,
  Search,
  ShieldAlert,
} from "lucide-react";
import { AuthGuard } from "@/components/AuthGuard";
import { TopNav } from "@/components/TopNav";
import { useCyberOps } from "@/context/CyberOpsContext";
import { classifyLogLevel, fetchProjectLogs } from "@/lib/api";
import type { HackerLog } from "@/lib/types";

function escapeCsvCell(value: unknown): string {
  const str = String(value ?? "");
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

const TRAP_FILTERS = ["ALL", "web_bait", "canary_pdf", "fake_env"] as const;

function AuditVaultContent() {
  const { activeProject } = useCyberOps();

  const [logs, setLogs] = useState<HackerLog[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [sqliOnly, setSqliOnly] = useState(false);
  const [trapFilter, setTrapFilter] = useState<(typeof TRAP_FILTERS)[number]>("ALL");

  const loadLogs = useCallback(async () => {
    if (!activeProject) return;
    setLoading(true);
    setError(null);
    try {
      const res = await fetchProjectLogs(activeProject.id, 500);
      setLogs(res.logs ?? []);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to load audit logs."
      );
    } finally {
      setLoading(false);
    }
  }, [activeProject]);

  useEffect(() => {
    void loadLogs();
  }, [loadLogs]);

  const filteredLogs = useMemo(() => {
    const q = query.trim().toLowerCase();
    return logs.filter((log) => {
      if (sqliOnly && !log.is_sqli) return false;
      if (trapFilter !== "ALL" && log.trap_type !== trapFilter) return false;
      if (!q) return true;
      return [
        log.ip_address,
        log.city,
        log.country,
        log.isp,
        log.endpoint,
        log.trap_type,
        log.device_signature,
        log.payload_captured ?? "",
      ]
        .join(" ")
        .toLowerCase()
        .includes(q);
    });
  }, [logs, query, sqliOnly, trapFilter]);

  const handleExportCsv = () => {
    if (!activeProject || filteredLogs.length === 0) return;

    const headers = [
      "id",
      "created_at",
      "severity",
      "trap_type",
      "is_sqli",
      "ip_address",
      "city",
      "country",
      "isp",
      "lat",
      "lon",
      "device_signature",
      "endpoint",
      "payload_captured",
    ];

    const rows = filteredLogs.map((log) =>
      [
        log.id,
        log.created_at,
        classifyLogLevel(log),
        log.trap_type,
        log.is_sqli,
        log.ip_address,
        log.city,
        log.country,
        log.isp,
        log.lat,
        log.lon,
        log.device_signature,
        log.endpoint,
        log.payload_captured ?? "",
      ]
        .map(escapeCsvCell)
        .join(",")
    );

    const csv = [headers.join(","), ...rows].join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `cyberops-audit-${activeProject.id.slice(0, 8)}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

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
              Choose a project in the Workspace Hub to view its Forensic Audit
              Vault.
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

  return (
    <div className="min-h-screen bg-[#050a0c] text-white">
      <TopNav />

      <main className="mx-auto max-w-[1920px] px-4 py-6 lg:px-6">
        {/* Header */}
        <div className="mb-5 flex flex-col justify-between gap-4 border-b border-[#0f3d3e] pb-5 md:flex-row md:items-end">
          <div>
            <div className="font-mono text-[10px] uppercase tracking-[0.22em] text-[#2dd4bf]">
              FORENSIC AUDIT VAULT // MAX 500 RETENTION
            </div>
            <h1 className="mt-1 font-sans text-2xl font-semibold tracking-tight text-white">
              Breach Event Archive — {activeProject.project_name}
            </h1>
            <p className="mt-1 font-mono text-[11px] text-[#64748b]">
              SHOWING {filteredLogs.length} OF {logs.length} CAPTURED EVENTS
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => void loadLogs()}
              disabled={loading}
              className="inline-flex items-center gap-1.5 rounded-sm border border-[#0f3d3e] bg-[#081014] px-3 py-2 font-mono text-[10px] uppercase tracking-[0.14em] text-[#2dd4bf] hover:border-[#10b981] hover:bg-[#092620] disabled:opacity-50"
            >
              <RefreshCw
                className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`}
              />
              <span>SYNC</span>
            </button>
            <button
              type="button"
              onClick={handleExportCsv}
              disabled={filteredLogs.length === 0}
              className="inline-flex items-center gap-1.5 rounded-sm border border-[#10b981] bg-[#092620] px-3.5 py-2 font-mono text-[10px] uppercase tracking-[0.14em] text-[#2dd4bf] transition-colors hover:bg-[#10b981] hover:text-[#050a0c] disabled:cursor-not-allowed disabled:opacity-40"
            >
              <Download className="h-3.5 w-3.5" />
              <span>EXPORT CSV</span>
            </button>
          </div>
        </div>

        {/* Filter Toolbar */}
        <div className="mb-4 flex flex-col gap-3 rounded-sm border border-[#0f3d3e] bg-[#081014] p-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="relative flex-1 max-w-md">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#64748b]" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search IP, city, ISP, endpoint, payload..."
              className="w-full rounded-sm border border-[#0f3d3e] bg-[#050a0c] py-2 pl-9 pr-3 font-mono text-xs text-white placeholder-[#475569] outline-none focus:border-[#10b981]"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {TRAP_FILTERS.map((filter) => (
              <button
                key={filter}
                type="button"
                onClick={() => setTrapFilter(filter)}
                className={`rounded-sm border px-2.5 py-1.5 font-mono text-[10px] uppercase tracking-[0.12em] transition-colors ${
                  trapFilter === filter
                    ? "border-[#10b981] bg-[#092620] text-[#2dd4bf]"
                    : "border-[#0f3d3e] bg-[#050a0c] text-[#64748b] hover:text-white"
                }`}
              >
                {filter}
              </button>
            ))}

            <button
              type="button"
              onClick={() => setSqliOnly((v) => !v)}
              className={`inline-flex items-center gap-1.5 rounded-sm border px-3 py-1.5 font-mono text-[10px] uppercase tracking-[0.14em] transition-colors ${
                sqliOnly
                  ? "border-[#ef4444] bg-[#ef4444]/15 text-[#ef4444]"
                  : "border-[#0f3d3e] bg-[#050a0c] text-[#94a3b8] hover:border-[#ef4444]/60 hover:text-[#ef4444]"
              }`}
            >
              <ShieldAlert className="h-3.5 w-3.5" />
              <span>SQLI ONLY</span>
            </button>
          </div>
        </div>

        {error && (
          <div className="mb-4 flex items-center gap-2 rounded-sm border border-[#ef4444]/80 bg-[#ef4444]/10 p-3 font-mono text-xs text-[#ef4444]">
            <AlertTriangle className="h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {/* Monospace Forensic Table */}
        <div className="overflow-x-auto rounded-sm border border-[#0f3d3e] bg-[#081014]">
          <table className="w-full min-w-[1040px] border-collapse font-mono text-[11px]">
            <thead>
              <tr className="border-b border-[#0f3d3e] bg-[#050a0c] text-left text-[10px] uppercase tracking-[0.14em] text-[#64748b]">
                <th className="px-3 py-2.5">TIME</th>
                <th className="px-3 py-2.5">LEVEL</th>
                <th className="px-3 py-2.5">TRAP</th>
                <th className="px-3 py-2.5">IP ADDRESS</th>
                <th className="px-3 py-2.5">LOCATION</th>
                <th className="px-3 py-2.5">ISP</th>
                <th className="px-3 py-2.5">DEVICE</th>
                <th className="px-3 py-2.5">PAYLOAD</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#0f3d3e]/60">
              {loading && logs.length === 0 ? (
                <tr>
                  <td
                    colSpan={8}
                    className="px-4 py-14 text-center text-[#2dd4bf]"
                  >
                    <Loader2 className="mr-2 inline h-4 w-4 animate-spin" />
                    QUERYING AUDIT VAULT...
                  </td>
                </tr>
              ) : filteredLogs.length === 0 ? (
                <tr>
                  <td
                    colSpan={8}
                    className="px-4 py-14 text-center text-[#64748b]"
                  >
                    NO MATCHING FORENSIC RECORDS FOUND
                  </td>
                </tr>
              ) : (
                filteredLogs.map((log) => {
                  const level = classifyLogLevel(log);
                  const levelClass =
                    level === "BREACH"
                      ? "border-[#ef4444] bg-[#ef4444]/10 text-[#ef4444]"
                      : level === "WARN"
                      ? "border-[#f59e0b]/80 bg-[#f59e0b]/10 text-[#f59e0b]"
                      : "border-[#0f3d3e] bg-[#092620] text-[#2dd4bf]";

                  return (
                    <tr
                      key={log.id}
                      className="transition-colors hover:bg-[#050a0c]"
                    >
                      <td className="whitespace-nowrap px-3 py-2.5 tabular-nums text-[#94a3b8]">
                        {new Date(log.created_at).toLocaleString("en-GB", {
                          hour12: false,
                          month: "2-digit",
                          day: "2-digit",
                          hour: "2-digit",
                          minute: "2-digit",
                          second: "2-digit",
                        })}
                      </td>
                      <td className="whitespace-nowrap px-3 py-2.5">
                        <span
                          className={`inline-block rounded-sm border px-1.5 py-0.5 text-[9px] tracking-[0.12em] ${levelClass}`}
                        >
                          {level}
                        </span>
                      </td>
                      <td className="whitespace-nowrap px-3 py-2.5 uppercase text-[#cbd5e1]">
                        {log.trap_type}
                      </td>
                      <td className="whitespace-nowrap px-3 py-2.5 tabular-nums text-[#2dd4bf]">
                        {log.ip_address}
                      </td>
                      <td className="whitespace-nowrap px-3 py-2.5 text-white">
                        {log.city}, {log.country}
                      </td>
                      <td className="max-w-[180px] truncate px-3 py-2.5 text-[#94a3b8]">
                        {log.isp}
                      </td>
                      <td className="whitespace-nowrap px-3 py-2.5 text-[#64748b]">
                        {log.device_signature}
                      </td>
                      <td
                        className="max-w-[300px] truncate px-3 py-2.5 text-[#cbd5e1]"
                        title={log.payload_captured ?? ""}
                      >
                        {log.payload_captured || "—"}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </main>
    </div>
  );
}

export default function LogsPage() {
  return (
    <AuthGuard>
      <AuditVaultContent />
    </AuthGuard>
  );
}
