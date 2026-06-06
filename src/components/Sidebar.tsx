'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { clsx } from 'clsx';
import {
  ShoppingCart, Layers, History, ListChecks, Plus, Code2, LifeBuoy,
  type LucideIcon,
} from 'lucide-react';

interface NavItem {
  href: string;
  label: string;
  icon: LucideIcon;
}

const NAV: NavItem[] = [
  { href: '/',           label: 'New Order',      icon: ShoppingCart },
  { href: '/mass-order', label: 'Mass Order',     icon: Layers },
  { href: '/orders',     label: 'Orders History', icon: History },
  { href: '/services',   label: 'Services',       icon: ListChecks },
  { href: '/add-funds',  label: 'Add Funds',      icon: Plus },
  { href: '/api-docs',   label: 'API',            icon: Code2 },
  { href: '/tickets',    label: 'Tickets',        icon: LifeBuoy },
];

export function Sidebar() {
  const pathname = usePathname();

  return (
    <aside className="hidden w-64 shrink-0 flex-col border-r border-white/5 bg-black/30 p-4 backdrop-blur-xl lg:flex">
      <Link href="/" className="mb-8 flex items-center gap-2 px-2">
        <div className="h-8 w-8 rounded-lg bg-gradient-to-br from-sky-400 to-cyan-300 shadow-glow-sky" />
        <div>
          <div className="text-sm font-semibold tracking-tight">morethanpanel</div>
          <div className="text-[10px] uppercase tracking-widest text-white/40">reseller</div>
        </div>
      </Link>

      <nav className="space-y-1">
        {NAV.map(({ href, label, icon: Icon }) => {
          const active = href === '/' ? pathname === '/' : pathname.startsWith(href);
          return (
            <Link
              key={href}
              href={href}
              className={clsx(
                'group flex w-full items-center gap-3 rounded-lg px-3 py-2 text-sm transition',
                active
                  ? 'bg-white/[0.06] text-white shadow-inner'
                  : 'text-white/60 hover:bg-white/[0.03] hover:text-white',
              )}
            >
              <Icon className={clsx('h-4 w-4 transition', active ? 'text-sky-300' : 'text-white/40 group-hover:text-white/70')} />
              {label}
            </Link>
          );
        })}
      </nav>

      <div className="mt-auto rounded-xl border border-white/5 bg-white/[0.02] p-3 text-[11px] text-white/40">
        v1.0.0 · build local
      </div>
    </aside>
  );
}
