'use client';

import { useState, useTransition } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { clsx } from 'clsx';
import { Loader2, Plus, CheckCircle2, AlertCircle } from 'lucide-react';

import { topUpAction, type TopUpResponse } from '@/actions/topUp.server';

const Schema = z.object({ amount: z.coerce.number().positive().max(10_000) });
type Values = z.infer<typeof Schema>;

const QUICK = [10, 50, 100, 500];

export function AddFundsForm({ initialBalance }: { initialBalance: string }) {
  const [pending, startTransition] = useTransition();
  const [balance, setBalance] = useState(initialBalance);
  const [result, setResult] = useState<TopUpResponse | null>(null);

  const { register, handleSubmit, setValue, watch, formState: { errors } } = useForm<Values>({
    resolver: zodResolver(Schema),
    defaultValues: { amount: 50 },
  });
  const amount = watch('amount');

  const submit = handleSubmit((values) => {
    setResult(null);
    startTransition(async () => {
      const res = await topUpAction(values);
      setResult(res);
      if (res.ok) setBalance(res.newBalance);
    });
  });

  return (
    <section className="relative overflow-hidden rounded-2xl border border-white/10 bg-gradient-to-br from-white/[0.04] to-white/[0.01] p-6 shadow-2xl backdrop-blur-xl">
      <div className="pointer-events-none absolute -top-24 -right-24 h-64 w-64 rounded-full bg-emerald-500/10 blur-3xl" />

      <div className="relative">
        <div className="mb-6 flex items-center justify-between">
          <div>
            <h2 className="text-xl font-semibold tracking-tight text-white">Manual top-up</h2>
            <p className="mt-0.5 text-sm text-white/50">
              Dev-only. Production deposits go through Stripe / CryptoBot.
            </p>
          </div>
          <div className="rounded-xl border border-white/10 bg-white/[0.03] px-4 py-2 text-right">
            <div className="text-[10px] uppercase tracking-widest text-white/40">Balance</div>
            <div className="font-mono text-lg font-semibold text-emerald-400">
              ${Number(balance).toFixed(2)}
            </div>
          </div>
        </div>

        <form onSubmit={submit} className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          <div>
            <label className="mb-1.5 block text-xs font-medium uppercase tracking-wider text-white/50">
              Amount
            </label>
            <input
              type="number"
              step="0.01"
              {...register('amount')}
              className="w-full rounded-xl border border-white/10 bg-white/[0.03] px-3 py-2.5 font-mono text-lg text-white outline-none transition focus:border-emerald-400/50 focus:bg-white/[0.05] focus:ring-2 focus:ring-emerald-400/20"
            />
            {errors.amount && (
              <p className="mt-1.5 text-xs text-rose-400">{errors.amount.message}</p>
            )}

            <div className="mt-3 flex flex-wrap gap-2">
              {QUICK.map((q) => (
                <button
                  key={q}
                  type="button"
                  onClick={() => setValue('amount', q, { shouldValidate: true })}
                  className={clsx(
                    'rounded-full border px-3 py-1 text-xs font-medium transition',
                    Number(amount) === q
                      ? 'border-emerald-400/40 bg-emerald-400/15 text-emerald-200'
                      : 'border-white/10 bg-white/[0.02] text-white/60 hover:bg-white/[0.06] hover:text-white',
                  )}
                >
                  +${q}
                </button>
              ))}
            </div>
          </div>

          <div className="flex flex-col justify-between gap-3">
            <div className="rounded-xl border border-emerald-400/20 bg-emerald-400/[0.04] px-4 py-3">
              <div className="text-[10px] uppercase tracking-widest text-white/40">After</div>
              <div className="font-mono text-2xl font-semibold text-emerald-300">
                ${(Number(balance) + Number(amount || 0)).toFixed(2)}
              </div>
            </div>

            <motion.button
              type="submit"
              disabled={pending}
              whileTap={{ scale: 0.98 }}
              className={clsx(
                'flex items-center justify-center gap-2 rounded-xl px-5 py-3 text-sm font-semibold transition',
                'bg-gradient-to-r from-emerald-400 to-teal-300 text-neutral-950 shadow-[0_0_30px_-10px_rgba(52,211,153,0.8)] hover:from-emerald-300 hover:to-teal-200',
                'disabled:cursor-not-allowed disabled:from-white/10 disabled:to-white/10 disabled:text-white/30 disabled:shadow-none',
              )}
            >
              {pending ? (
                <><Loader2 className="h-4 w-4 animate-spin" /> Crediting…</>
              ) : (
                <><Plus className="h-4 w-4" /> Add funds</>
              )}
            </motion.button>
          </div>
        </form>

        <AnimatePresence>
          {result && (
            <motion.div
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              className={clsx(
                'mt-4 flex items-start gap-2 rounded-lg border px-3 py-2 text-xs',
                result.ok
                  ? 'border-emerald-400/30 bg-emerald-400/10 text-emerald-200'
                  : 'border-rose-400/30 bg-rose-400/10 text-rose-200',
              )}
            >
              {result.ok
                ? <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
                : <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />}
              <span>
                {result.ok
                  ? <>Credited. New balance: <span className="font-mono">${Number(result.newBalance).toFixed(2)}</span>.</>
                  : result.error}
              </span>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </section>
  );
}
