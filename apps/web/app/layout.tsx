import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "WintrBetter - Chess Analysis Reinvented",
  description:
    "Upload a PGN, let Stockfish crunch the lines, and receive a sharable deep-dive report in minutes.",
  icons: [{ rel: "icon", url: "/favicon.ico" }]
};

export default function RootLayout(props: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="min-h-screen bg-slate-950 text-slate-100 antialiased">
        <div className="mx-auto flex min-h-screen w-full max-w-6xl flex-col px-4 py-10 md:px-8">
          <header className="flex flex-col gap-2 pb-8">
            <h1 className="text-3xl font-semibold text-white md:text-4xl">
              WintrBetter
            </h1>
            <p className="max-w-2xl text-sm text-slate-300 md:text-base">
              Production-grade chess analysis with Stockfish, realtime progress,
              and exportable reports ready for your team.
            </p>
          </header>
          <main className="flex-1">{props.children}</main>
          <footer className="pt-10 text-xs text-slate-500">
            Copyright {new Date().getFullYear()} WintrBetter. Built for Ubuntu +
            Cloudflare.
          </footer>
        </div>
      </body>
    </html>
  );
}
