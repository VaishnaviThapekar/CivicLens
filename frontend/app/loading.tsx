export default function Loading() {
  return (
    <main className="flex-1 flex items-center justify-center min-h-[50vh] p-6 bg-[#FFFFFF] dark:bg-[#0F141C]">
      <div className="flex flex-col items-center space-y-4">
        {/* Animated Spinner with Civic Theme */}
        <div className="relative w-12 h-12">
          <div className="absolute inset-0 rounded-full border-4 border-[#287C73]/20"></div>
          <div className="absolute inset-0 rounded-full border-4 border-t-[#287C73] animate-spin"></div>
        </div>

        <div className="text-center space-y-1">
          <p className="text-xs font-black tracking-widest text-[#287C73] uppercase">
            CivicLens Engine
          </p>
          <p className="text-xs text-[#4B6363] dark:text-[#94A3B8] animate-pulse">
            Syncing municipal telemetry &amp; live grid data...
          </p>
        </div>
      </div>
    </main>
  );
}
