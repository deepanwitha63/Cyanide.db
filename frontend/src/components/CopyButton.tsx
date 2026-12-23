"use client";

import React, { useState } from "react";
import { Check, Copy } from "lucide-react";

interface CopyButtonProps {
  value: string;
  label?: string;
  className?: string;
}

export function CopyButton({ value, label = "COPY", className = "" }: CopyButtonProps) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard API fallback
      const textarea = document.createElement("textarea");
      textarea.value = value;
      textarea.style.position = "fixed";
      textarea.style.opacity = "0";
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand("copy");
      document.body.removeChild(textarea);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    }
  };

  return (
    <button
      type="button"
      onClick={handleCopy}
      className={`inline-flex items-center gap-1.5 rounded-sm border px-2.5 py-1 font-mono text-[10px] tracking-[0.12em] transition-colors ${
        copied
          ? "border-[#10b981] bg-[#092620] text-[#2dd4bf]"
          : "border-[#0f3d3e] bg-[#050a0c] text-[#94a3b8] hover:border-[#10b981] hover:text-white"
      } ${className}`}
    >
      {copied ? (
        <Check className="h-3 w-3 text-[#2dd4bf]" strokeWidth={2} />
      ) : (
        <Copy className="h-3 w-3" strokeWidth={1.75} />
      )}
      <span>{copied ? "COPIED" : label}</span>
    </button>
  );
}
