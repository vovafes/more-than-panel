import Link from 'next/link';
import { Wallet } from 'lucide-react';

export function Topbar({ balance, title, subtitle }: {
  balance: string;
  title: string;
  subtitle?: string;
}) {
  return (
    <header className="mb-6 flex items-center justify-between">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">{title}</h1>
        {subtitle && <p className="text-sm text-white/40">{subtitle}</p>}
      </div>

      <div className="flex items-center gap-3">
        <div className="flex items-center gap-2 rounded-xl border border-white/10 bg-white/[0.03] px-3 py-2">
          <Wallet className="h-4 w-4 text-emerald-400" />
          <span className="font-mono text-sm font-semibold text-emerald-300">${balance}</span>
        </div>
        <Link
          href="/add-funds"
          className="rounded-xl border border-sky-400/30 bg-sky-400/10 px-4 py-2 text-sm font-medium text-sky-200 transition hover:bg-sky-400/20"
        >
          + Add funds
        </Link>
        <div className="h-9 w-9 rounded-full bg-gradient-to-br from-fuchsia-400 to-sky-400 ring-2 ring-white/10" />
      </div>
    </header>
  );
}
