import React from 'react';

export const BoardSyncSkeleton: React.FC<{ label?: string }> = ({
  label = 'Đang đồng bộ bàn cờ...',
}) => {
  return (
    <div className="w-full max-w-[680px] flex flex-col items-center gap-2 animate-pulse">
      {/* Top PlayerBar skeleton */}
      <div className="w-full h-11 rounded-xl bg-stone-900/80 border border-stone-800 px-3 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <div className="w-7 h-7 rounded-lg bg-stone-800" />
          <div className="w-28 h-3.5 rounded bg-stone-800" />
        </div>
        <div className="w-16 h-7 rounded-lg bg-stone-800" />
      </div>

      {/* ChessBoard skeleton */}
      <div className="w-full board-frame rounded-2xl p-2.5 sm:p-3.5 relative">
        <div className="w-full aspect-square rounded-xl overflow-hidden grid grid-cols-8 grid-rows-8 bg-stone-900/90 relative">
          {Array.from({ length: 64 }).map((_, i) => {
            const r = Math.floor(i / 8);
            const c = i % 8;
            const isLight = (r + c) % 2 === 0;
            return (
              <div
                key={i}
                className={isLight ? 'bg-stone-800/75' : 'bg-stone-900/90'}
              />
            );
          })}
          <div className="absolute inset-0 flex items-center justify-center bg-stone-950/35 backdrop-blur-[1px]">
            <div className="px-4 py-2 rounded-full bg-stone-950/90 border border-amber-400/40 shadow-xl flex items-center gap-2.5">
              <span className="w-3.5 h-3.5 rounded-full border-2 border-amber-400 border-t-transparent animate-spin" />
              <span className="text-xs sm:text-sm font-semibold text-amber-200">{label}</span>
            </div>
          </div>
        </div>
      </div>

      {/* Bottom PlayerBar skeleton */}
      <div className="w-full h-11 rounded-xl bg-stone-900/80 border border-stone-800 px-3 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <div className="w-7 h-7 rounded-lg bg-stone-800" />
          <div className="w-24 h-3.5 rounded bg-stone-800" />
        </div>
        <div className="w-16 h-7 rounded-lg bg-stone-800" />
      </div>
    </div>
  );
};

export const FullPageSkeleton: React.FC<{ label?: string }> = ({ label }) => {
  return (
    <div className="max-w-7xl mx-auto px-3 sm:px-5 py-3 lg:py-4">
      {/* Header skeleton */}
      <header className="flex items-center justify-between gap-2.5 mb-3.5 pb-3 border-b border-stone-800/80 animate-pulse">
        <div className="flex items-center gap-2.5">
          <div className="w-10 h-10 rounded-xl bg-stone-800/90 border border-stone-700/60" />
          <h1 className="text-base sm:text-lg font-extrabold tracking-tight text-amber-50">
            BlackPro Chess
          </h1>
          <div className="w-16 h-5 rounded-full bg-stone-800/70" />
        </div>
        <div className="flex items-center gap-1.5">
          <div className="w-24 h-8 rounded-lg bg-stone-800/80" />
          <div className="w-8 h-8 rounded-lg bg-stone-800/80" />
          <div className="w-8 h-8 rounded-lg bg-stone-800/80" />
          <div className="w-8 h-8 rounded-lg bg-stone-800/80" />
          <div className="w-16 h-8 rounded-lg bg-amber-500/30" />
        </div>
      </header>

      {/* Main grid skeleton */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 lg:gap-6 items-start">
        <div className="lg:col-span-8 xl:col-span-8 flex flex-col items-center">
          <BoardSyncSkeleton label={label ?? 'Đang tải bàn cờ...'} />
        </div>

        {/* SidePanel skeleton */}
        <div className="lg:col-span-4 xl:col-span-4 flex flex-col gap-3 animate-pulse">
          <div className="glass-panel rounded-2xl p-3.5 space-y-3">
            <div className="h-6 w-40 rounded bg-stone-800" />
            <div className="h-9 w-full rounded-xl bg-stone-900/90 border border-stone-800" />
            <div className="h-9 w-full rounded-xl bg-stone-900/90 border border-stone-800" />
            <div className="grid grid-cols-2 gap-2">
              <div className="h-9 rounded-lg bg-stone-800/80" />
              <div className="h-9 rounded-lg bg-stone-800/80" />
            </div>
          </div>

          <div className="glass-panel rounded-2xl p-3.5 space-y-2.5">
            <div className="h-7 w-28 rounded-lg bg-stone-800" />
            <div className="space-y-1.5">
              <div className="h-6 w-full rounded-lg bg-stone-900/80" />
              <div className="h-6 w-5/6 rounded-lg bg-stone-900/80" />
              <div className="h-6 w-4/6 rounded-lg bg-stone-900/80" />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
