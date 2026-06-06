'use client';

// =============================================================================
//  <NewOrderForm /> — the "New Order" surface of the client dashboard.
// =============================================================================
//  Design notes:
//   • Two-pane layout: left = category browser + service picker, right = order
//     details + live total.
//   • Rate is quoted per-1000 (SMM convention); total recomputes on every
//     keystroke without re-rendering the whole tree (memoised selector).
//   • Submission goes through a Server Action; UI uses useTransition so React
//     handles the pending state without bespoke booleans.
//   • Skeleton on initial catalog load — never a blank pane.
// =============================================================================

import { useEffect, useMemo, useState, useTransition } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { motion, AnimatePresence } from 'framer-motion';
import { Search, Link2, Zap, AlertCircle, CheckCircle2, Loader2 } from 'lucide-react';
import { z } from 'zod';
import { clsx } from 'clsx';

import { createOrderAction, type CreateOrderResponse } from '@/actions/createOrder.server';

// ─── Types ───────────────────────────────────────────────────────────────────

export interface ServiceDTO {
  id: string;
  name: string;
  category: string;
  /** per-1000 rate, stringified Decimal */
  rate: string;
  min: number;
  max: number;
  dripFeed: boolean;
  description: string | null;
}

const FormSchema = z.object({
  serviceId: z.string().min(1, 'Pick a service'),
  link:      z.string().url('Enter a valid URL'),
  quantity:  z.coerce.number().int().positive(),
});
type FormValues = z.infer<typeof FormSchema>;

// ─── Small UI primitives (kept inline so this file is drop-in) ───────────────

const SkeletonRow = () => (
  <div className="h-10 rounded-lg bg-white/[0.03] animate-pulse" />
);

const Field = ({ label, hint, error, children }: {
  label: string; hint?: string; error?: string; children: React.ReactNode;
}) => (
  <label className="block">
    <div className="mb-1.5 flex items-baseline justify-between">
      <span className="text-xs font-medium uppercase tracking-wider text-white/50">{label}</span>
      {hint && <span className="text-[11px] text-white/30">{hint}</span>}
    </div>
    {children}
    {error && (
      <div className="mt-1.5 flex items-center gap-1.5 text-xs text-rose-400">
        <AlertCircle className="h-3 w-3" /> {error}
      </div>
    )}
  </label>
);

// ─── Component ───────────────────────────────────────────────────────────────

export function NewOrderForm({
  initialBalance,
}: {
  initialBalance: string; // stringified Decimal — formatted server-side
}) {
  const [services, setServices] = useState<ServiceDTO[] | null>(null);
  const [query, setQuery] = useState('');
  const [activeCategory, setActiveCategory] = useState<string>('All');
  const [balance, setBalance] = useState(initialBalance);
  const [serverResult, setServerResult] = useState<CreateOrderResponse | null>(null);
  const [pending, startTransition] = useTransition();

  const {
    register, handleSubmit, watch, setValue, reset,
    formState: { errors },
  } = useForm<FormValues>({
    resolver: zodResolver(FormSchema),
    defaultValues: { serviceId: '', link: '', quantity: 100 },
  });

  // Fetch catalog once.
  useEffect(() => {
    let cancelled = false;
    fetch('/api/services', { cache: 'no-store' })
      .then((r) => r.json())
      .then((data: ServiceDTO[]) => { if (!cancelled) setServices(data); })
      .catch(() => { if (!cancelled) setServices([]); });
    return () => { cancelled = true; };
  }, []);

  // ─── Derivations ──────────────────────────────────────────────────────────

  const categories = useMemo(() => {
    if (!services) return ['All'];
    const set = new Set(services.map((s) => s.category || 'Uncategorised'));
    return ['All', ...Array.from(set).sort()];
  }, [services]);

  const filtered = useMemo(() => {
    if (!services) return [];
    const q = query.trim().toLowerCase();
    return services.filter((s) => {
      const inCat = activeCategory === 'All' || (s.category || 'Uncategorised') === activeCategory;
      if (!inCat) return false;
      if (!q) return true;
      return s.name.toLowerCase().includes(q) || s.category.toLowerCase().includes(q);
    });
  }, [services, query, activeCategory]);

  const serviceId = watch('serviceId');
  const quantity  = watch('quantity');

  const selected = useMemo(
    () => services?.find((s) => s.id === serviceId) ?? null,
    [services, serviceId],
  );

  const total = useMemo(() => {
    if (!selected || !quantity || !Number.isFinite(Number(quantity))) return 0;
    return (Number(selected.rate) * Number(quantity)) / 1000;
  }, [selected, quantity]);

  const insufficient = total > Number(balance);

  // ─── Submit ──────────────────────────────────────────────────────────────

  const onSubmit = handleSubmit((values) => {
    setServerResult(null);
    startTransition(async () => {
      const res = await createOrderAction(values);
      setServerResult(res);
      if (res.ok) {
        setBalance(res.newBalance);
        reset({ serviceId: '', link: '', quantity: 100 });
      }
    });
  });

  // ─── Render ──────────────────────────────────────────────────────────────

  return (
    <motion.section
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.35, ease: 'easeOut' }}
      className="relative overflow-hidden rounded-2xl border border-white/10 bg-gradient-to-br from-white/[0.04] to-white/[0.01] p-6 shadow-2xl backdrop-blur-xl"
    >
      {/* Ambient gradient halo */}
      <div className="pointer-events-none absolute -top-24 -right-24 h-64 w-64 rounded-full bg-sky-500/10 blur-3xl" />
      <div className="pointer-events-none absolute -bottom-24 -left-24 h-64 w-64 rounded-full bg-emerald-500/10 blur-3xl" />

      <header className="relative mb-6 flex items-center justify-between">
        <div>
          <h2 className="text-xl font-semibold tracking-tight text-white">New Order</h2>
          <p className="mt-0.5 text-sm text-white/50">Pick a service, drop a link, hit launch.</p>
        </div>
        <div className="rounded-xl border border-white/10 bg-white/[0.03] px-4 py-2 text-right">
          <div className="text-[10px] uppercase tracking-widest text-white/40">Balance</div>
          <div className="font-mono text-lg font-semibold text-emerald-400">
            ${Number(balance).toFixed(2)}
          </div>
        </div>
      </header>

      <form onSubmit={onSubmit} className="relative grid grid-cols-1 gap-6 lg:grid-cols-5">
        {/* ─── Catalog (left) ─────────────────────────────────────────── */}
        <div className="lg:col-span-2 space-y-3">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-white/30" />
            <input
              type="text"
              placeholder="Search services…"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              className="w-full rounded-xl border border-white/10 bg-white/[0.03] py-2.5 pl-10 pr-3 text-sm text-white placeholder:text-white/30 outline-none transition focus:border-sky-400/50 focus:bg-white/[0.05] focus:ring-2 focus:ring-sky-400/20"
            />
          </div>

          <div className="flex items-center justify-between px-1">
            <span className="text-[10px] uppercase tracking-widest text-white/40">
              Categories ({categories.length - 1})
            </span>
            {activeCategory !== 'All' && (
              <button
                type="button"
                onClick={() => setActiveCategory('All')}
                className="text-[10px] uppercase tracking-widest text-sky-300 hover:text-sky-200"
              >
                Reset
              </button>
            )}
          </div>
          <div className="max-h-[180px] space-y-0.5 overflow-y-auto rounded-xl border border-white/5 bg-white/[0.02] p-2 pr-1">
            {categories.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setActiveCategory(cat)}
                title={cat}
                className={clsx(
                  'block w-full truncate rounded-md px-2 py-1 text-left text-xs font-medium transition',
                  activeCategory === cat
                    ? 'bg-sky-400/15 text-sky-200'
                    : 'text-white/60 hover:bg-white/[0.04] hover:text-white',
                )}
              >
                {cat}
              </button>
            ))}
          </div>

          <div className="flex items-center justify-between px-1">
            <span className="text-[10px] uppercase tracking-widest text-white/40">
              Services
            </span>
            <span className="text-[10px] text-white/30">{filtered.length}</span>
          </div>
          <div className="max-h-[340px] space-y-1.5 overflow-y-auto pr-1">
            {services === null && Array.from({ length: 6 }).map((_, i) => <SkeletonRow key={i} />)}

            {services !== null && filtered.length === 0 && (
              <div className="rounded-lg border border-dashed border-white/10 px-4 py-8 text-center text-sm text-white/40">
                No services match your search.
              </div>
            )}

            {filtered.map((s) => {
              const isActive = s.id === serviceId;
              return (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => setValue('serviceId', s.id, { shouldValidate: true })}
                  className={clsx(
                    'group w-full rounded-lg border px-3 py-2.5 text-left transition',
                    isActive
                      ? 'border-sky-400/40 bg-sky-400/10 shadow-[0_0_20px_-8px_rgba(56,189,248,0.6)]'
                      : 'border-white/5 bg-white/[0.02] hover:border-white/15 hover:bg-white/[0.05]',
                  )}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="truncate text-sm font-medium text-white">{s.name}</div>
                      <div className="mt-0.5 text-[11px] text-white/40">{s.category}</div>
                    </div>
                    <div className="shrink-0 text-right">
                      <div className="font-mono text-xs text-emerald-400">
                        ${(Number(s.rate)).toFixed(3)}
                      </div>
                      <div className="text-[10px] text-white/30">per 1k</div>
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
          <input type="hidden" {...register('serviceId')} />
          {errors.serviceId && (
            <div className="text-xs text-rose-400">{errors.serviceId.message}</div>
          )}
        </div>

        {/* ─── Order details (right) ──────────────────────────────────── */}
        <div className="lg:col-span-3 space-y-4">
          <AnimatePresence mode="wait">
            {selected ? (
              <motion.div
                key={selected.id}
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                transition={{ duration: 0.18 }}
                className="rounded-xl border border-white/10 bg-white/[0.02] p-4"
              >
                <div className="mb-3 flex items-start justify-between gap-3">
                  <div>
                    <div className="text-sm font-semibold text-white">{selected.name}</div>
                    <div className="text-xs text-white/40">{selected.category}</div>
                  </div>
                  {selected.dripFeed && (
                    <span className="rounded-md border border-sky-400/30 bg-sky-400/10 px-2 py-0.5 text-[10px] font-medium uppercase tracking-wider text-sky-300">
                      Drip-feed
                    </span>
                  )}
                </div>

                <div className="grid grid-cols-3 gap-2 text-center">
                  <div className="rounded-lg bg-white/[0.03] px-2 py-1.5">
                    <div className="text-[10px] uppercase text-white/40">Min</div>
                    <div className="font-mono text-sm text-white">{selected.min.toLocaleString()}</div>
                  </div>
                  <div className="rounded-lg bg-white/[0.03] px-2 py-1.5">
                    <div className="text-[10px] uppercase text-white/40">Max</div>
                    <div className="font-mono text-sm text-white">{selected.max.toLocaleString()}</div>
                  </div>
                  <div className="rounded-lg bg-white/[0.03] px-2 py-1.5">
                    <div className="text-[10px] uppercase text-white/40">Rate / 1k</div>
                    <div className="font-mono text-sm text-emerald-400">${Number(selected.rate).toFixed(3)}</div>
                  </div>
                </div>

                {selected.description && (
                  <p className="mt-3 text-xs leading-relaxed text-white/50">{selected.description}</p>
                )}
              </motion.div>
            ) : (
              <div className="rounded-xl border border-dashed border-white/10 px-4 py-10 text-center text-sm text-white/30">
                Select a service to continue.
              </div>
            )}
          </AnimatePresence>

          <Field label="Target link" error={errors.link?.message}>
            <div className="relative">
              <Link2 className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-white/30" />
              <input
                {...register('link')}
                type="url"
                placeholder="https://instagram.com/your-profile"
                className="w-full rounded-xl border border-white/10 bg-white/[0.03] py-2.5 pl-10 pr-3 text-sm text-white placeholder:text-white/30 outline-none transition focus:border-sky-400/50 focus:bg-white/[0.05] focus:ring-2 focus:ring-sky-400/20"
              />
            </div>
          </Field>

          <Field
            label="Quantity"
            hint={selected ? `${selected.min.toLocaleString()} – ${selected.max.toLocaleString()}` : undefined}
            error={errors.quantity?.message}
          >
            <input
              {...register('quantity')}
              type="number"
              min={selected?.min ?? 1}
              max={selected?.max ?? undefined}
              className="w-full rounded-xl border border-white/10 bg-white/[0.03] px-3 py-2.5 font-mono text-sm text-white outline-none transition focus:border-sky-400/50 focus:bg-white/[0.05] focus:ring-2 focus:ring-sky-400/20"
            />
          </Field>

          {/* Live calculator */}
          <motion.div
            layout
            className={clsx(
              'flex items-center justify-between rounded-xl border px-4 py-3 transition',
              insufficient
                ? 'border-rose-400/30 bg-rose-400/[0.05]'
                : 'border-emerald-400/20 bg-emerald-400/[0.04]',
            )}
          >
            <div>
              <div className="text-[10px] uppercase tracking-widest text-white/40">Total</div>
              <div className="font-mono text-2xl font-semibold text-emerald-300">
                ${total.toFixed(4)}
              </div>
            </div>
            {insufficient && (
              <div className="flex items-center gap-1.5 text-xs text-rose-300">
                <AlertCircle className="h-4 w-4" /> Insufficient balance
              </div>
            )}
          </motion.div>

          {/* Submit */}
          <motion.button
            type="submit"
            disabled={pending || !selected || insufficient}
            whileTap={{ scale: 0.98 }}
            className={clsx(
              'group relative flex w-full items-center justify-center gap-2 overflow-hidden rounded-xl px-5 py-3 text-sm font-semibold transition',
              'bg-gradient-to-r from-sky-400 to-cyan-300 text-neutral-950 shadow-[0_0_30px_-10px_rgba(56,189,248,0.8)]',
              'hover:from-sky-300 hover:to-cyan-200',
              'disabled:cursor-not-allowed disabled:from-white/10 disabled:to-white/10 disabled:text-white/30 disabled:shadow-none',
            )}
          >
            {pending ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Placing order…
              </>
            ) : (
              <>
                <Zap className="h-4 w-4" />
                Place order
              </>
            )}
          </motion.button>

          {/* Result toast */}
          <AnimatePresence>
            {serverResult && (
              <motion.div
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                className={clsx(
                  'flex items-start gap-2 rounded-lg border px-3 py-2 text-xs',
                  serverResult.ok
                    ? 'border-emerald-400/30 bg-emerald-400/10 text-emerald-200'
                    : 'border-rose-400/30 bg-rose-400/10 text-rose-200',
                )}
              >
                {serverResult.ok
                  ? <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
                  : <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />}
                <span>
                  {serverResult.ok
                    ? <>Order <span className="font-mono">#{serverResult.orderId.slice(0, 8)}</span> placed — charged ${Number(serverResult.charge).toFixed(4)}.</>
                    : serverResult.error}
                </span>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </form>
    </motion.section>
  );
}
