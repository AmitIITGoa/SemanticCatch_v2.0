import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "SemanticCache • Ollama LLM Proxy & Token Savings",
  description:
    "Next.js semantic caching layer for local Ollama LLMs with real-time token usage, hit rate, and latency telemetry.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="dark">
      <body className="h-full bg-app font-sans text-ink antialiased">{children}</body>
    </html>
  );
}
