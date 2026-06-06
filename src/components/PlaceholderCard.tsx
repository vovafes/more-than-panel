import type { LucideIcon } from 'lucide-react';

export function PlaceholderCard({
  icon: Icon, title, description,
}: { icon: LucideIcon; title: string; description: string }) {
  return (
    <div className="relative overflow-hidden rounded-2xl border border-white/10 bg-gradient-to-br from-white/[0.04] to-white/[0.01] p-10 shadow-2xl backdrop-blur-xl">
      <div className="pointer-events-none absolute -top-24 -right-24 h-64 w-64 rounded-full bg-sky-500/10 blur-3xl" />
      <div className="pointer-events-none absolute -bottom-24 -left-24 h-64 w-64 rounded-full bg-emerald-500/10 blur-3xl" />

      <div className="relative flex flex-col items-center text-center">
        <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl border border-white/10 bg-white/[0.04]">
          <Icon className="h-6 w-6 text-sky-300" />
        </div>
        <h2 className="text-lg font-semibold text-white">{title}</h2>
        <p className="mt-1 max-w-md text-sm text-white/50">{description}</p>
        <div className="mt-4 rounded-full border border-white/10 bg-white/[0.02] px-3 py-1 text-[10px] uppercase tracking-widest text-white/40">
          coming soon
        </div>
      </div>
    </div>
  );
}
