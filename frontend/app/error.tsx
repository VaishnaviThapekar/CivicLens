"use client";

import { useEffect } from "react";
import Link from "next/link";
import { AlertOctagon, RotateCcw, Home } from "lucide-react";

export default function Error({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    // Log unexpected client runtime errors for telemetry
    console.error("CivicLens Runtime Error:", error);
  }, [error]);

  return (
    <main className="flex-1 flex items-center justify-center px-4 sm:px-6 lg:px-8 py-20 bg-[#F7F6F2] dark:bg-[#0B0F17]">
      <div className="max-w-md w-full text-center space-y-6 bg-white dark:bg-[#161E2E] p-8 rounded-3xl border border-[#E7E9E4] dark:border-[#2D3B54] shadow-xl">
        <div className="mx-auto w-16 h-16 rounded-2xl bg-rose-500/10 dark:bg-rose-500/20 flex items-center justify-center border border-rose-500/30">
          <AlertOctagon className="w-8 h-8 text-rose-500" />
        </div>

        <div className="space-y-2">
          <span className="text-[10px] font-black uppercase tracking-wider px-2.5 py-0.5 rounded-full bg-rose-500/10 text-rose-500 border border-rose-500/20">
            Telemetry Exception
          </span>
          <h2 className="text-2xl font-black text-[#102C2B] dark:text-white">
            Something Went Wrong
          </h2>
          <p className="text-xs text-[#4B6363] dark:text-[#94A3B8]">
            An unexpected error occurred while rendering the civic interface. You can attempt to reload the active view or return safely.
          </p>
        </div>

        {error.message && (
          <div className="p-3 bg-rose-50/50 dark:bg-rose-950/20 border border-rose-200 dark:border-rose-900/40 rounded-xl text-left">
            <p className="text-[11px] font-mono text-rose-700 dark:text-rose-400 break-words">
              {error.message}
            </p>
          </div>
        )}

        <div className="flex flex-col sm:flex-row gap-3 justify-center pt-2">
          <button
            onClick={() => reset()}
            className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-[#287C73] text-white font-bold text-xs hover:bg-[#20635C] transition-all shadow-md"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Try Again</span>
          </button>

          <Link
            href="/"
            className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-white dark:bg-[#0F141C] text-[#102C2B] dark:text-white border border-[#E7E9E4] dark:border-[#2D3B54] font-bold text-xs hover:border-[#287C73] transition-all"
          >
            <Home className="w-3.5 h-3.5 text-[#287C73]" />
            <span>Go to Dashboard</span>
          </Link>
        </div>
      </div>
    </main>
  );
}
