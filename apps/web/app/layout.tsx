import type { Metadata } from "next";
import "./globals.css";
import { TerminalNavClient } from "@/components/layout/terminal-nav-client";

export const metadata: Metadata = {
  title: "Circle Monitor",
  description: "Circle company fundamentals + Usdc network intelligence",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body>
        <div className="mx-auto grid min-h-dvh max-w-[1680px] grid-cols-1 xl:grid-cols-[260px_1fr]">
          <TerminalNavClient />
          <main className="px-4 py-5 md:px-6 xl:px-8">
            {children}
            <footer className="mt-10 border-t border-zinc-200 pt-4 text-xs text-zinc-500">
              Created by{" "}
              <a
                href="https://x.com/0xjiawei"
                target="_blank"
                rel="noreferrer"
                className="text-zinc-700 underline decoration-zinc-300 underline-offset-2 hover:text-zinc-900"
              >
                @0xjiawei
              </a>{" "}
              with GPT 5.4 and Codex
            </footer>
          </main>
        </div>
      </body>
    </html>
  );
}
