import { NewOrderForm } from '@/components/NewOrderForm';
import { Wallet, ShoppingCart, History, Layers, Plus, Code2, LifeBuoy } from 'lucide-react';

// =============================================================================
//  Minimal dashboard shell — wraps <NewOrderForm /> in the sidebar/topbar layout
//  described in the spec. Replace the static balance with a real session lookup
//  once auth is wired.
// =============================================================================

const navItems = [
  { label: 'New Order',     icon: ShoppingCart, active: true },
  { label: 'Mass Order',    icon: Layers,       active: false },
  { label: 'Orders History',icon: History,      active: false },
  { label: 'Services',      icon: Layers,       active: false },
  { label: 'Add Funds',     icon: Plus,         active: false },
  { label: 'API',           icon: Code2,        active: false },
  { label: 'Tickets',       icon: LifeBuoy,     active: false },
];

export default function HomePage() {
  const balance = '0.00'; // TODO: load from getSessionUser() once auth is in

  return (
    <div className="flex min-h-screen">
      {/* ─── Sidebar ──────────────────────────────────────────────────── */}
      <aside className="hidden w-64 shrink-0 border-r border-white/5 bg-black/30 p-4 backdrop-blur-xl lg:flex lg:flex-col">
        <div className="mb-8 flex items-center gap-2 px-2">
          <div className="h-8 w-8 rounded-lg bg-gradient-to-br from-sky-400 to-cyan-300 shadow-glow-sky" />
          <div>
            <div className="text-sm font-semibold tracking-tight">morethanpanel</div>
            <div className="text-[10px] uppercase tracking-widest text-white/40">reseller</div>
          </div>
        </div>

        <nav className="space-y-1">
          {navItems.map(({ label, icon: Icon, active }) => (
            <button
              key={label}
              className={`group flex w-full items-center gap-3 rounded-lg px-3 py-2 text-sm transition ${
                active
                  ? 'bg-white/[0.06] text-white shadow-inner'
                  : 'text-white/60 hover:bg-white/[0.03] hover:text-white'
              }`}
            >
              <Icon className={`h-4 w-4 ${active ? 'text-sky-300' : 'text-white/40 group-hover:text-white/70'}`} />
              {label}
            </button>
          ))}
        </nav>

        <div className="mt-auto rounded-xl border border-white/5 bg-white/[0.02] p-3 text-[11px] text-white/40">
          v1.0.0 · build local
        </div>
      </aside>

      {/* ─── Main ─────────────────────────────────────────────────────── */}
      <main className="flex-1 px-6 py-6 lg:px-10 lg:py-8">
        {/* Topbar */}
        <header className="mb-6 flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight">Dashboard</h1>
            <p className="text-sm text-white/40">Launch orders, watch numbers go up.</p>
          </div>

          <div className="flex items-center gap-3">
            <div className="flex items-center gap-2 rounded-xl border border-white/10 bg-white/[0.03] px-3 py-2">
              <Wallet className="h-4 w-4 text-emerald-400" />
              <span className="font-mono text-sm font-semibold text-emerald-300">${balance}</span>
            </div>
            <button className="rounded-xl border border-sky-400/30 bg-sky-400/10 px-4 py-2 text-sm font-medium text-sky-200 transition hover:bg-sky-400/20">
              + Add funds
            </button>
            <div className="h-9 w-9 rounded-full bg-gradient-to-br from-fuchsia-400 to-sky-400 ring-2 ring-white/10" />
          </div>
        </header>

        <NewOrderForm initialBalance={balance} />
      </main>
    </div>
  );
}
