import Link from "next/link";
import { AlertTriangle, Home, Map, FileText, ArrowRight } from "lucide-react";

export default function NotFound() {
  return (
    <main className="flex-1 flex items-center justify-center px-4 sm:px-6 lg:px-8 py-20 bg-gradient-to-b from-[#F7F6F2] to-white dark:from-[#0B0F17] dark:to-[#0F141C]">
      <div className="max-w-md w-full text-center space-y-8">
        <div className="mx-auto w-20 h-20 rounded-3xl bg-[#287C73]/10 dark:bg-[#287C73]/20 flex items-center justify-center border border-[#287C73]/30 shadow-lg">
          <AlertTriangle className="w-10 h-10 text-[#287C73]" />
        </div>

        <div className="space-y-2">
          <span className="text-xs font-black tracking-widest uppercase px-3 py-1 rounded-full bg-[#287C73]/10 text-[#287C73] border border-[#287C73]/20">
            Error 404 • Resource Not Found
          </span>
          <h1 className="text-3xl font-black text-[#102C2B] dark:text-white tracking-tight">
            Page Not Located
          </h1>
          <p className="text-sm text-[#4B6363] dark:text-[#94A3B8]">
            The civic report, ward dossier, or dashboard you are trying to access does not exist or may have been moved.
          </p>
        </div>

        <div className="flex flex-col sm:flex-row gap-3 justify-center pt-2">
          <Link
            href="/"
            className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-2xl bg-[#287C73] text-white font-bold text-sm hover:bg-[#20635C] transition-all shadow-md group"
          >
            <Home className="w-4 h-4" />
            <span>Return to Home</span>
          </Link>

          <Link
            href="/map"
            className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-2xl bg-white dark:bg-[#161E2E] text-[#102C2B] dark:text-white border border-[#E7E9E4] dark:border-[#2D3B54] font-bold text-sm hover:border-[#287C73] transition-all"
          >
            <Map className="w-4 h-4 text-[#287C73]" />
            <span>Civic Map</span>
          </Link>
        </div>

        <div className="pt-6 border-t border-[#E7E9E4] dark:border-[#2D3B54] text-xs text-[#4B6363] dark:text-[#94A3B8] flex items-center justify-center gap-4">
          <Link href="/citizen" className="hover:text-[#287C73] transition-colors flex items-center gap-1">
            <FileText className="w-3.5 h-3.5" /> File Report
          </Link>
          <span>•</span>
          <Link href="/explore" className="hover:text-[#287C73] transition-colors flex items-center gap-1">
            <span>Explore City Grid</span> <ArrowRight className="w-3 h-3" />
          </Link>
        </div>
      </div>
    </main>
  );
}
