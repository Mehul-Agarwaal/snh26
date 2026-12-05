export function DemoPage() {
  return (
    <div className="h-screen flex flex-col bg-slate-950 text-slate-100">
      <header className="h-11 px-4 bg-slate-900 border-b border-slate-800 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <span className="font-bold text-sm text-indigo-400">StateSync Multi-Device Demo</span>
          <span className="text-xs text-slate-400 hidden sm:inline">
            Side-by-side live sync, offline edits, conflict resolution & cross-device resume
          </span>
        </div>
        <a
          href="/"
          className="px-2.5 py-1 rounded bg-slate-800 hover:bg-slate-700 text-xs text-slate-200"
        >
          Back to Single View
        </a>
      </header>

      <div className="flex-1 grid grid-cols-1 lg:grid-cols-12 gap-3 p-3 min-h-0">
        {/* Laptop A Frame */}
        <div className="lg:col-span-7 flex flex-col rounded-xl border border-slate-800 overflow-hidden bg-slate-900">
          <div className="px-3 py-1.5 bg-slate-900 border-b border-slate-800 text-xs font-medium text-slate-300 flex items-center justify-between">
            <span>💻 Laptop A (1280px)</span>
            <span className="text-[10px] text-slate-500 font-mono">deviceId=laptop-a</span>
          </div>
          <iframe
            title="Laptop A"
            src="/?deviceId=laptop-a&deviceName=Laptop+A&deviceType=laptop"
            className="flex-1 w-full border-0 bg-slate-950"
          />
        </div>

        {/* Tablet B Frame */}
        <div className="lg:col-span-5 flex flex-col rounded-xl border border-slate-800 overflow-hidden bg-slate-900">
          <div className="px-3 py-1.5 bg-slate-900 border-b border-slate-800 text-xs font-medium text-slate-300 flex items-center justify-between">
            <span>📱 Tablet B (768px)</span>
            <span className="text-[10px] text-slate-500 font-mono">deviceId=tablet-b</span>
          </div>
          <iframe
            title="Tablet B"
            src="/?deviceId=tablet-b&deviceName=Tablet+B&deviceType=tablet"
            className="flex-1 w-full border-0 bg-slate-950"
          />
        </div>
      </div>
    </div>
  );
}
