"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  ArrowUpRight,
  Crosshair,
  FolderPlus,
  Globe,
  Loader2,
  Radar,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  Webhook,
} from "lucide-react";
import { AuthGuard } from "@/components/AuthGuard";
import { CopyButton } from "@/components/CopyButton";
import { TopNav } from "@/components/TopNav";
import { useCyberOps } from "@/context/CyberOpsContext";
import { createProject } from "@/lib/api";
import { MAX_PROJECTS, type Project } from "@/lib/types";

function WorkspaceContent() {
  const router = useRouter();
  const {
    userId,
    userEmail,
    isDemoMode,
    projects,
    activeProject,
    loadingProjects,
    projectsError,
    setActiveProject,
    refreshProjects,
  } = useCyberOps();

  const [projectName, setProjectName] = useState("");
  const [domainUrl, setDomainUrl] = useState("");
  const [webhookUrl, setWebhookUrl] = useState("");
  const [creating, setCreating] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [formSuccess, setFormSuccess] = useState<string | null>(null);

  const usedSlots = projects.length;
  const quotaReached = usedSlots >= MAX_PROJECTS;
  const quotaPct = Math.min(100, (usedSlots / MAX_PROJECTS) * 100);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!userId || quotaReached) return;
    setFormError(null);
    setFormSuccess(null);
    setCreating(true);

    try {
      const res = await createProject({
        user_id: userId,
        project_name: projectName.trim(),
        domain_url: domainUrl.trim() || null,
        discord_webhook_url: webhookUrl.trim() || null,
      });
      setProjectName("");
      setDomainUrl("");
      setWebhookUrl("");
      setActiveProject(res.project);
      await refreshProjects(userId);
      setFormSuccess(
        `Project "${res.project.project_name}" deployed with 3 active traps.`
      );
    } catch (err) {
      setFormError(
        err instanceof Error ? err.message : "Failed to deploy project."
      );
    } finally {
      setCreating(false);
    }
  };

  const selectAndOpen = (project: Project, target: "/dashboard" | "/traps") => {
    setActiveProject(project);
    router.push(target);
  };

  return (
    <div className="min-h-screen bg-[#050a0c] text-white">
      <TopNav />

      <main className="mx-auto max-w-[1600px] px-4 py-6 lg:px-6">
        {/* Header + Operator info */}
        <div className="mb-6 flex flex-col justify-between gap-4 border-b border-[#0f3d3e] pb-5 md:flex-row md:items-end">
          <div>
            <div className="font-mono text-[10px] uppercase tracking-[0.22em] text-[#2dd4bf]">
              MULTI-TENANT WORKSPACE HUB
            </div>
            <h1 className="mt-1 font-sans text-2xl font-semibold tracking-tight text-white">
              Active Honeypot Projects
            </h1>
            <p className="mt-1 font-mono text-[11px] text-[#64748b]">
              OPERATOR: {userEmail || userId}{" "}
              {isDemoMode && (
                <span className="ml-2 rounded-sm border border-[#f59e0b]/70 px-1.5 py-0.5 text-[9px] text-[#f59e0b]">
                  DEMO UUID
                </span>
              )}
            </p>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => void refreshProjects()}
              disabled={loadingProjects}
              className="inline-flex items-center gap-1.5 rounded-sm border border-[#0f3d3e] bg-[#081014] px-3 py-2 font-mono text-[10px] uppercase tracking-[0.14em] text-[#2dd4bf] transition-colors hover:border-[#10b981] hover:bg-[#092620] disabled:opacity-50"
            >
              <RefreshCw
                className={`h-3.5 w-3.5 ${loadingProjects ? "animate-spin" : ""}`}
              />
              <span>REFRESH</span>
            </button>
            {activeProject && (
              <Link
                href="/dashboard"
                className="inline-flex items-center gap-1.5 rounded-sm border border-[#10b981] bg-[#092620] px-3.5 py-2 font-mono text-[10px] uppercase tracking-[0.14em] text-[#2dd4bf] transition-colors hover:bg-[#10b981] hover:text-[#050a0c]"
              >
                <Radar className="h-3.5 w-3.5" />
                <span>OPEN COMMAND CENTER</span>
              </Link>
            )}
          </div>
        </div>

        {/* Visual X / 5 SLOTS ALLOCATED Quota Bar */}
        <section className="mb-6 rounded-sm border border-[#0f3d3e] bg-[#081014] p-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="font-mono text-[11px] uppercase tracking-[0.18em] text-[#2dd4bf]">
              {usedSlots} / {MAX_PROJECTS} SLOTS ALLOCATED
            </div>
            <div className="font-mono text-[10px] uppercase tracking-[0.14em] text-[#64748b]">
              {quotaReached
                ? "QUOTA LIMIT REACHED — CREATION LOCKED"
                : `${MAX_PROJECTS - usedSlots} DEPLOYMENT SLOTS AVAILABLE`}
            </div>
          </div>

          <div className="mt-3 grid grid-cols-5 gap-2">
            {Array.from({ length: MAX_PROJECTS }).map((_, idx) => {
              const filled = idx < usedSlots;
              return (
                <div
                  key={idx}
                  className={`h-2 rounded-sm border transition-colors ${
                    filled
                      ? quotaReached
                        ? "border-[#f59e0b] bg-[#f59e0b]/70"
                        : "border-[#10b981] bg-[#10b981]/80"
                      : "border-[#0f3d3e] bg-[#050a0c]"
                  }`}
                />
              );
            })}
          </div>
          <div className="mt-1.5 h-0.5 w-full bg-[#050a0c]">
            <div
              className={`h-full transition-all duration-300 ${
                quotaReached ? "bg-[#f59e0b]" : "bg-[#2dd4bf]"
              }`}
              style={{ width: `${quotaPct}%` }}
            />
          </div>
        </section>

        {projectsError && (
          <div className="mb-6 flex items-center gap-2 rounded-sm border border-[#ef4444]/80 bg-[#ef4444]/10 p-3 font-mono text-xs text-[#ef4444]">
            <AlertTriangle className="h-4 w-4 shrink-0" />
            <span>
              Backend sync error: {projectsError}. Confirm FastAPI is running on{" "}
              NEXT_PUBLIC_API_URL.
            </span>
          </div>
        )}

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* Left: Project list */}
          <section className="space-y-3 lg:col-span-8">
            <div className="flex items-center justify-between">
              <h2 className="font-mono text-[11px] uppercase tracking-[0.18em] text-[#64748b]">
                DEPLOYED ENVIRONMENTS ({projects.length})
              </h2>
            </div>

            {loadingProjects && projects.length === 0 ? (
              <div className="flex items-center justify-center rounded-sm border border-[#0f3d3e] bg-[#081014] py-16 font-mono text-xs tracking-[0.14em] text-[#2dd4bf]">
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                LOADING PROJECTS...
              </div>
            ) : projects.length === 0 ? (
              <div className="rounded-sm border border-dashed border-[#0f3d3e] bg-[#081014] px-6 py-16 text-center">
                <p className="font-mono text-xs uppercase tracking-[0.16em] text-[#64748b]">
                  NO ACTIVE HONEYPOT PROJECTS
                </p>
                <p className="mt-2 font-mono text-[11px] text-[#475569]">
                  Deploy your first project on the right to auto-provision Web
                  Bait, Canary PDF, and Fake .env traps.
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                {projects.map((project) => {
                  const isActive = activeProject?.id === project.id;
                  const breached = Boolean(project.is_breached);

                  return (
                    <article
                      key={project.id}
                      onClick={() => setActiveProject(project)}
                      className={`cursor-pointer rounded-sm border bg-[#081014] p-4 transition-colors ${
                        isActive
                          ? breached
                            ? "border-[#ef4444]"
                            : "border-[#10b981]"
                          : "border-[#0f3d3e] hover:border-[#2dd4bf]/60"
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            {breached ? (
                              <ShieldAlert className="h-4 w-4 shrink-0 text-[#ef4444]" />
                            ) : (
                              <ShieldCheck className="h-4 w-4 shrink-0 text-[#10b981]" />
                            )}
                            <h3 className="truncate font-sans text-base font-semibold text-white">
                              {project.project_name}
                            </h3>
                          </div>
                          <p className="mt-1 truncate font-mono text-[10px] text-[#64748b]">
                            ID: {project.id}
                          </p>
                        </div>

                        <span
                          className={`shrink-0 rounded-sm border px-2 py-0.5 font-mono text-[9px] uppercase tracking-[0.14em] ${
                            breached
                              ? "border-[#ef4444] bg-[#ef4444]/10 text-[#ef4444]"
                              : "border-[#10b981]/60 bg-[#092620] text-[#2dd4bf]"
                          }`}
                        >
                          {breached ? "BREACH ALERT" : "NOMINAL"}
                        </span>
                      </div>

                      <div className="mt-4 space-y-1.5 border-y border-[#0f3d3e]/70 py-3 font-mono text-[10px]">
                        <div className="flex items-center justify-between gap-2">
                          <span className="flex items-center gap-1.5 text-[#64748b]">
                            <Globe className="h-3 w-3" />
                            DOMAIN
                          </span>
                          <span className="truncate text-[#94a3b8]">
                            {project.domain_url || "Unbound / Standalone"}
                          </span>
                        </div>
                        <div className="flex items-center justify-between gap-2">
                          <span className="flex items-center gap-1.5 text-[#64748b]">
                            <Webhook className="h-3 w-3" />
                            DISCORD
                          </span>
                          <span
                            className={
                              project.discord_webhook_url
                                ? "text-[#10b981]"
                                : "text-[#475569]"
                            }
                          >
                            {project.discord_webhook_url
                              ? "CONFIGURED"
                              : "DISABLED"}
                          </span>
                        </div>
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[#64748b]">CLIENT TOKEN</span>
                          <CopyButton
                            value={project.client_token}
                            label={`${project.client_token.slice(0, 8)}...`}
                          />
                        </div>
                      </div>

                      <div className="mt-3 flex items-center justify-between gap-2">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            selectAndOpen(project, "/traps");
                          }}
                          className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-sm border border-[#0f3d3e] bg-[#050a0c] px-2.5 py-1.5 font-mono text-[10px] uppercase tracking-[0.12em] text-[#94a3b8] transition-colors hover:border-[#2dd4bf] hover:text-[#2dd4bf]"
                        >
                          <Crosshair className="h-3 w-3" />
                          <span>TRAPS</span>
                        </button>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            selectAndOpen(project, "/dashboard");
                          }}
                          className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-sm border border-[#10b981] bg-[#092620] px-2.5 py-1.5 font-mono text-[10px] uppercase tracking-[0.12em] text-[#2dd4bf] transition-colors hover:bg-[#10b981] hover:text-[#050a0c]"
                        >
                          <span>RADAR</span>
                          <ArrowUpRight className="h-3 w-3" />
                        </button>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </section>

          {/* Right: Create new project panel */}
          <aside className="lg:col-span-4">
            <div className="rounded-sm border border-[#0f3d3e] bg-[#081014] p-5">
              <div className="mb-4 flex items-center gap-2 border-b border-[#0f3d3e] pb-3 font-mono text-[11px] uppercase tracking-[0.18em] text-[#2dd4bf]">
                <FolderPlus className="h-3.5 w-3.5" />
                <span>DEPLOY NEW PROJECT</span>
              </div>

              {formError && (
                <div className="mb-4 rounded-sm border border-[#ef4444]/80 bg-[#ef4444]/10 p-2.5 font-mono text-[11px] text-[#ef4444]">
                  {formError}
                </div>
              )}

              {formSuccess && (
                <div className="mb-4 rounded-sm border border-[#10b981] bg-[#092620] p-2.5 font-mono text-[11px] text-[#2dd4bf]">
                  {formSuccess}
                </div>
              )}

              <form onSubmit={handleCreate} className="space-y-4">
                <div>
                  <label
                    htmlFor="project-name"
                    className="mb-1.5 block font-mono text-[10px] uppercase tracking-[0.16em] text-[#64748b]"
                  >
                    Project Name *
                  </label>
                  <input
                    id="project-name"
                    type="text"
                    required
                    maxLength={100}
                    disabled={quotaReached || creating}
                    value={projectName}
                    onChange={(e) => setProjectName(e.target.value)}
                    placeholder="prod-api-decoy"
                    className="w-full rounded-sm border border-[#0f3d3e] bg-[#050a0c] px-3 py-2 font-mono text-xs text-white placeholder-[#334155] outline-none transition-colors focus:border-[#10b981] disabled:cursor-not-allowed disabled:opacity-50"
                  />
                </div>

                <div>
                  <label
                    htmlFor="domain-url"
                    className="mb-1.5 block font-mono text-[10px] uppercase tracking-[0.16em] text-[#64748b]"
                  >
                    Protected Domain (Optional)
                  </label>
                  <input
                    id="domain-url"
                    type="text"
                    maxLength={255}
                    disabled={quotaReached || creating}
                    value={domainUrl}
                    onChange={(e) => setDomainUrl(e.target.value)}
                    placeholder="https://app.example.com"
                    className="w-full rounded-sm border border-[#0f3d3e] bg-[#050a0c] px-3 py-2 font-mono text-xs text-white placeholder-[#334155] outline-none transition-colors focus:border-[#10b981] disabled:cursor-not-allowed disabled:opacity-50"
                  />
                </div>

                <div>
                  <label
                    htmlFor="discord-webhook"
                    className="mb-1.5 block font-mono text-[10px] uppercase tracking-[0.16em] text-[#64748b]"
                  >
                    Discord Webhook URL (Optional)
                  </label>
                  <input
                    id="discord-webhook"
                    type="url"
                    disabled={quotaReached || creating}
                    value={webhookUrl}
                    onChange={(e) => setWebhookUrl(e.target.value)}
                    placeholder="https://discord.com/api/webhooks/..."
                    className="w-full rounded-sm border border-[#0f3d3e] bg-[#050a0c] px-3 py-2 font-mono text-xs text-white placeholder-[#334155] outline-none transition-colors focus:border-[#10b981] disabled:cursor-not-allowed disabled:opacity-50"
                  />
                </div>

                <div className="rounded-sm border border-[#0f3d3e] bg-[#050a0c] p-3 font-mono text-[10px] text-[#64748b]">
                  <div className="uppercase tracking-[0.14em] text-[#94a3b8]">
                    AUTO-PROVISIONED TRAPS (3/3):
                  </div>
                  <ul className="mt-1.5 space-y-1 text-[#2dd4bf]">
                    <li>+ web_bait (/admin-login SQLi honeypot)</li>
                    <li>+ canary_pdf (/canary.gif tracking pixel)</li>
                    <li>+ fake_env (/internal-key credential trap)</li>
                  </ul>
                </div>

                <button
                  type="submit"
                  disabled={quotaReached || creating || !projectName.trim()}
                  className="flex w-full items-center justify-center gap-2 rounded-sm border border-[#10b981] bg-[#092620] px-4 py-2.5 font-mono text-xs uppercase tracking-[0.16em] text-[#2dd4bf] transition-colors hover:bg-[#10b981] hover:text-[#050a0c] disabled:cursor-not-allowed disabled:border-[#0f3d3e] disabled:bg-[#050a0c] disabled:text-[#475569]"
                >
                  {creating ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <FolderPlus className="h-3.5 w-3.5" />
                  )}
                  <span>
                    {quotaReached ? "QUOTA FULL (5/5)" : "DEPLOY PROJECT"}
                  </span>
                </button>
              </form>
            </div>
          </aside>
        </div>
      </main>
    </div>
  );
}

export default function ProjectsPage() {
  return (
    <AuthGuard>
      <WorkspaceContent />
    </AuthGuard>
  );
}
