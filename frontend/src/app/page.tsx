import Link from "next/link";
import { ArrowDown, ArrowUpRight, Shield } from "lucide-react";
import { GlobeCanvas } from "@/components/GlobeCanvas";

const METADATA_COLUMNS = [
  { label: "YOU ARE IN", value: "CYANIDE.DB" },
  { label: "ACTIVE DEFENSE", value: "HONEYPOTS & CANARIES" },
  { label: "TELEMETRY", value: "REAL-TIME OSINT" },
  { label: "SYSTEM STATUS", value: "ONLINE", status: true },
];

export default function LandingPage() {
  return (
    <main className="relative flex min-h-screen flex-col justify-between overflow-hidden bg-[#030708] text-white">
      {/* Lightweight 60fps HTML5 Canvas rotating wireframe globe */}
      <GlobeCanvas />

      {/* Faint horizon scan vignette so text stays razor sharp */}
      <div
        className="pointer-events-none fixed inset-0 z-[1]"
        style={{
          background:
            "linear-gradient(180deg, rgba(3,7,8,0.86) 0%, rgba(3,7,8,0.25) 38%, rgba(3,7,8,0.18) 65%, rgba(3,7,8,0.88) 100%)",
        }}
      />

      {/* Top Header Bar */}
      <header className="relative z-10 flex w-full items-center justify-between border-b border-[#0f3d3e]/60 px-6 py-5 lg:px-10">
        <Link href="/" className="flex items-center gap-3 group">
          <span className="flex h-8 w-8 items-center justify-center rounded-sm border border-[#0f3d3e] bg-[#050a0c]/80 transition-colors group-hover:border-[#10b981]">
            <Shield className="h-4 w-4 text-[#2dd4bf]" strokeWidth={1.75} />
          </span>
          <span className="font-mono text-sm font-medium tracking-[0.18em] text-white">
            cyanide.db
          </span>
        </Link>

        <Link
          href="/login"
          className="inline-flex items-center gap-2 rounded-sm border border-[#10b981] bg-[#050a0c]/70 px-5 py-2 font-mono text-[11px] uppercase tracking-[0.18em] text-[#2dd4bf] transition-colors hover:bg-[#092620] hover:text-white"
        >
          <span>Get Started</span>
          <ArrowUpRight className="h-3.5 w-3.5" strokeWidth={1.75} />
        </Link>
      </header>

      {/* Middle 4-column uppercase monospace metadata row */}
      <section className="relative z-10 mx-auto flex w-full max-w-[1600px] flex-1 flex-col justify-center px-6 py-12 lg:px-10">
        <div className="mb-10 max-w-2xl">
          <p className="mb-4 font-mono text-[11px] uppercase tracking-[0.24em] text-[#2dd4bf]">
            Deception-as-a-Service Platform
          </p>
          <h1 className="font-sans text-3xl font-medium leading-[1.12] tracking-tight text-white sm:text-5xl lg:text-6xl">
            Turn every unauthorized probe into actionable telemetry.
          </h1>
        </div>

        <div className="grid grid-cols-1 gap-4 border-y border-[#0f3d3e]/80 py-6 sm:grid-cols-2 lg:grid-cols-4 lg:gap-8">
          {METADATA_COLUMNS.map((col) => (
            <div key={col.label} className="space-y-1.5">
              <div className="font-mono text-[10px] uppercase tracking-[0.22em] text-[#64748b]">
                {col.label}:
              </div>
              <div className="flex items-center gap-2 font-mono text-xs font-medium uppercase tracking-[0.16em] text-white">
                {col.status && (
                  <span className="h-2 w-2 rounded-full bg-[#10b981] shadow-[0_0_8px_#10b981] animate-pulse" />
                )}
                <span className={col.status ? "text-[#10b981]" : "text-white"}>
                  {col.value}
                </span>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Bottom Massive Full-Width Display Wordmark over the lower globe edge */}
      <footer className="relative z-10 w-full px-4 pb-5 pt-2 lg:px-8">
        <div className="flex w-full items-end justify-between border-t border-[#0f3d3e]/40 pt-3">
          <span className="font-mono text-[10px] uppercase tracking-[0.22em] text-[#64748b]">
            ACTIVE DEFENSE GRID // V1.0
          </span>
          <Link
            href="/login"
            className="inline-flex items-center gap-2 font-mono text-[10px] uppercase tracking-[0.22em] text-[#2dd4bf] transition-colors hover:text-white"
          >
            <span>Enter Console</span>
            <ArrowDown className="h-3.5 w-3.5 animate-bounce" strokeWidth={1.75} />
          </Link>
        </div>

        <div
          className="mt-1 select-none overflow-hidden text-center font-sans font-bold leading-[0.86] tracking-[-0.045em] text-white"
          style={{
            fontSize: "clamp(3.6rem, 16.2vw, 18rem)",
          }}
        >
          cyanide.db
        </div>
      </footer>
    </main>
  );
}
