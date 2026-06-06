'use client';

import { useMemo, useState } from 'react';
import { Search } from 'lucide-react';
import { clsx } from 'clsx';

export interface ServiceRow {
  id: string;
  name: string;
  category: string;
  rate: string;
  min: number;
  max: number;
  dripFeed: boolean;
}

export function ServicesTable({ services }: { services: ServiceRow[] }) {
  const [query, setQuery] = useState('');

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return services;
    return services.filter(
      (s) => s.name.toLowerCase().includes(q) || s.category.toLowerCase().includes(q),
    );
  }, [services, query]);

  return (
    <section className="rounded-2xl border border-white/10 bg-white/[0.02] p-4 shadow-2xl backdrop-blur-xl">
      <div className="mb-3 flex items-center justify-between gap-3">
        <div className="relative flex-1 max-w-md">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-white/30" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Filter services…"
            className="w-full rounded-xl border border-white/10 bg-white/[0.03] py-2 pl-10 pr-3 text-sm text-white placeholder:text-white/30 outline-none transition focus:border-sky-400/50 focus:ring-2 focus:ring-sky-400/20"
          />
        </div>
        <div className="text-xs text-white/40">
          <span className="font-mono text-white/70">{filtered.length.toLocaleString()}</span>
          {' / '}
          <span className="font-mono">{services.length.toLocaleString()}</span> services
        </div>
      </div>

      <div className="overflow-hidden rounded-xl border border-white/5">
        <div className="grid grid-cols-12 gap-3 border-b border-white/5 bg-white/[0.02] px-3 py-2 text-[10px] uppercase tracking-widest text-white/40">
          <div className="col-span-1">#</div>
          <div className="col-span-5">Name</div>
          <div className="col-span-2">Category</div>
          <div className="col-span-1 text-right">Min</div>
          <div className="col-span-1 text-right">Max</div>
          <div className="col-span-2 text-right">Rate / 1k</div>
        </div>

        <div className="max-h-[640px] overflow-y-auto">
          {filtered.slice(0, 500).map((s, i) => (
            <div
              key={s.id}
              className="grid grid-cols-12 items-center gap-3 border-b border-white/5 px-3 py-2 text-xs transition hover:bg-white/[0.03] last:border-b-0"
            >
              <div className="col-span-1 font-mono text-white/30">{i + 1}</div>
              <div className="col-span-5 truncate text-white" title={s.name}>
                {s.name}
                {s.dripFeed && <span className="ml-1.5 rounded-md border border-sky-400/30 bg-sky-400/10 px-1 py-0.5 text-[9px] font-medium uppercase text-sky-300">drip</span>}
              </div>
              <div className="col-span-2 truncate text-white/50" title={s.category}>{s.category}</div>
              <div className="col-span-1 text-right font-mono text-white/60">{s.min.toLocaleString()}</div>
              <div className="col-span-1 text-right font-mono text-white/60">{s.max.toLocaleString()}</div>
              <div className="col-span-2 text-right font-mono text-emerald-300">${Number(s.rate).toFixed(3)}</div>
            </div>
          ))}
          {filtered.length > 500 && (
            <div className="px-3 py-2 text-center text-[10px] text-white/30">
              Showing first 500 of {filtered.length.toLocaleString()} matches — refine search to see the rest.
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
