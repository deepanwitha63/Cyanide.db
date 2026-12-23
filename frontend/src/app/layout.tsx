import type { Metadata } from "next";
import { Inter, JetBrains_Mono } from "next/font/google";
import { CyberOpsProvider } from "@/context/CyberOpsContext";
import "./globals.css";

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
  display: "swap",
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ["latin"],
  variable: "--font-jetbrains-mono",
  display: "swap",
});

export const metadata: Metadata = {
  title: "cyanide.db — CyberOps Active Defense",
  description:
    "Deception-as-a-Service platform for deploying honeypots, canary tokens, and real-time OSINT threat telemetry.",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html
      lang="en"
      className={`${inter.variable} ${jetbrainsMono.variable} dark`}
    >
      <body className="min-h-screen bg-[#050a0c] font-sans text-white antialiased selection:bg-[#10b981]/30 selection:text-[#2dd4bf]">
        <CyberOpsProvider>{children}</CyberOpsProvider>
      </body>
    </html>
  );
}
