"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  ArrowRight,
  Loader2,
  Shield,
  Terminal,
} from "lucide-react";
import { useCyberOps } from "@/context/CyberOpsContext";
import { isSupabaseConfigured, supabase } from "@/lib/supabase";

interface AuthFormProps {
  mode: "login" | "signup";
}

export function AuthForm({ mode }: AuthFormProps) {
  const router = useRouter();
  const { setSessionUser, enterDemoMode } = useCyberOps();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const isLogin = mode === "login";

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setNotice(null);

    if (!isSupabaseConfigured || !supabase) {
      setError(
        "Supabase credentials are missing in frontend/.env.local. Use Demo Mode to continue."
      );
      return;
    }

    setSubmitting(true);
    try {
      if (isLogin) {
        const { data, error: authError } =
          await supabase.auth.signInWithPassword({ email, password });
        if (authError) throw authError;
        const user = data.user;
        if (!user) throw new Error("No user returned by Supabase Auth.");
        setSessionUser({
          userId: user.id,
          email: user.email ?? email,
          demo: false,
        });
        router.push("/projects");
      } else {
        const { data, error: authError } = await supabase.auth.signUp({
          email,
          password,
        });
        if (authError) throw authError;
        if (data.session?.user) {
          setSessionUser({
            userId: data.session.user.id,
            email: data.session.user.email ?? email,
            demo: false,
          });
          router.push("/projects");
        } else {
          setNotice(
            "Operator account created. Confirm your email via the verification link, then sign in."
          );
        }
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Authentication failed.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleDemoMode = () => {
    enterDemoMode();
    router.push("/projects");
  };

  return (
    <div className="relative flex min-h-screen flex-col items-center justify-center bg-[#050a0c] px-4 py-10 tactical-grid">
      {/* Top return link */}
      <Link
        href="/"
        className="absolute left-6 top-6 flex items-center gap-2 font-mono text-[11px] uppercase tracking-[0.18em] text-[#64748b] transition-colors hover:text-[#2dd4bf]"
      >
        <Shield className="h-4 w-4 text-[#2dd4bf]" strokeWidth={1.75} />
        <span>cyanide.db</span>
      </Link>

      {/* Terminal Auth Card */}
      <div className="w-full max-w-md rounded-sm border border-[#0f3d3e] bg-[#081014] p-7">
        {/* Header bar */}
        <div className="mb-6 border-b border-[#0f3d3e] pb-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 font-mono text-[11px] uppercase tracking-[0.18em] text-[#2dd4bf]">
              <Terminal className="h-3.5 w-3.5" strokeWidth={1.75} />
              <span>{isLogin ? "OPERATOR ACCESS" : "REGISTER OPERATOR"}</span>
            </div>
            <span className="flex items-center gap-1.5 font-mono text-[10px] tracking-[0.14em] text-[#10b981]">
              <span className="h-1.5 w-1.5 rounded-full bg-[#10b981]" />
              TLS 1.3
            </span>
          </div>
          <h1 className="mt-3 font-sans text-2xl font-semibold tracking-tight text-white">
            {isLogin ? "Sign in to CyberOps" : "Create CyberOps account"}
          </h1>
          <p className="mt-1 font-mono text-[11px] text-[#64748b]">
            {isLogin
              ? "Authenticate via Supabase JWT to access your honeypot grid."
              : "Provision a multi-tenant workspace (5 project slots max)."}
          </p>
        </div>

        {error && (
          <div className="mb-4 flex items-start gap-2.5 rounded-sm border border-[#ef4444]/80 bg-[#ef4444]/10 p-3 font-mono text-[11px] text-[#ef4444]">
            <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {notice && (
          <div className="mb-4 rounded-sm border border-[#10b981] bg-[#092620] p-3 font-mono text-[11px] text-[#2dd4bf]">
            {notice}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label
              htmlFor="auth-email"
              className="mb-1.5 block font-mono text-[10px] uppercase tracking-[0.18em] text-[#64748b]"
            >
              Operator Email
            </label>
            <input
              id="auth-email"
              type="email"
              required
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="operator@domain.com"
              className="w-full rounded-sm border border-[#0f3d3e] bg-[#050a0c] px-3 py-2.5 font-mono text-xs text-white placeholder-[#334155] outline-none transition-colors focus:border-[#10b981]"
            />
          </div>

          <div>
            <label
              htmlFor="auth-password"
              className="mb-1.5 block font-mono text-[10px] uppercase tracking-[0.18em] text-[#64748b]"
            >
              Passphrase
            </label>
            <input
              id="auth-password"
              type="password"
              required
              minLength={6}
              autoComplete={isLogin ? "current-password" : "new-password"}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••••••"
              className="w-full rounded-sm border border-[#0f3d3e] bg-[#050a0c] px-3 py-2.5 font-mono text-xs text-white placeholder-[#334155] outline-none transition-colors focus:border-[#10b981]"
            />
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="flex w-full items-center justify-center gap-2 rounded-sm border border-[#10b981] bg-[#092620] px-4 py-2.5 font-mono text-xs uppercase tracking-[0.16em] text-[#2dd4bf] transition-colors hover:bg-[#10b981] hover:text-[#050a0c] disabled:cursor-not-allowed disabled:opacity-50"
          >
            {submitting ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <ArrowRight className="h-3.5 w-3.5" />
            )}
            <span>{isLogin ? "AUTHENTICATE" : "INITIALIZE ACCOUNT"}</span>
          </button>
        </form>

        {/* Divider */}
        <div className="my-5 flex items-center gap-3">
          <div className="h-px flex-1 bg-[#0f3d3e]" />
          <span className="font-mono text-[10px] tracking-[0.18em] text-[#64748b]">
            OR
          </span>
          <div className="h-px flex-1 bg-[#0f3d3e]" />
        </div>

        {/* One-click Demo Mode */}
        <button
          type="button"
          onClick={handleDemoMode}
          className="flex w-full items-center justify-center gap-2 rounded-sm border border-[#f59e0b]/70 bg-[#050a0c] px-4 py-2.5 font-mono text-[11px] uppercase tracking-[0.16em] text-[#f59e0b] transition-colors hover:border-[#f59e0b] hover:bg-[#f59e0b]/10"
        >
          <span>DEMO MODE (SKIP AUTH)</span>
        </button>

        {/* Switch between login/signup */}
        <div className="mt-6 border-t border-[#0f3d3e] pt-4 text-center font-mono text-[11px] text-[#64748b]">
          {isLogin ? (
            <>
              No credentials?{" "}
              <Link
                href="/signup"
                className="text-[#2dd4bf] underline-offset-4 hover:underline"
              >
                Register operator
              </Link>
            </>
          ) : (
            <>
              Already provisioned?{" "}
              <Link
                href="/login"
                className="text-[#2dd4bf] underline-offset-4 hover:underline"
              >
                Sign in
              </Link>
            </>
          )}
        </div>
      </div>

      {/* Footer identifier */}
      <p className="mt-6 font-mono text-[10px] tracking-[0.2em] text-[#475569]">
        CYBEROPS // ACTIVE DEFENSE COMMAND
      </p>
    </div>
  );
}
