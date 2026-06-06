import { clsx } from 'clsx';
import type { OrderStatus } from '@prisma/client';

const STATUS_STYLES: Record<OrderStatus, { bg: string; fg: string; dot: string }> = {
  PENDING:     { bg: 'bg-amber-400/10',   fg: 'text-amber-300',   dot: 'bg-amber-400' },
  IN_PROGRESS: { bg: 'bg-sky-400/10',     fg: 'text-sky-300',     dot: 'bg-sky-400 animate-pulse' },
  COMPLETED:   { bg: 'bg-emerald-400/10', fg: 'text-emerald-300', dot: 'bg-emerald-400' },
  PARTIAL:     { bg: 'bg-fuchsia-400/10', fg: 'text-fuchsia-300', dot: 'bg-fuchsia-400' },
  CANCELED:    { bg: 'bg-rose-400/10',    fg: 'text-rose-300',    dot: 'bg-rose-400' },
};

export interface OrderRow {
  id: string;
  serviceName: string;
  link: string;
  quantity: number;
  charge: string;
  status: OrderStatus;
  startCount: number | null;
  remains: number | null;
  createdAt: string;
}

export function OrdersTable({ orders }: { orders: OrderRow[] }) {
  if (orders.length === 0) {
    return (
      <div className="rounded-xl border border-dashed border-white/10 bg-white/[0.02] px-4 py-16 text-center text-sm text-white/40">
        No orders yet. Place your first one in <span className="text-white/70">New Order</span>.
      </div>
    );
  }

  return (
    <div className="overflow-hidden rounded-2xl border border-white/10 bg-white/[0.02] shadow-2xl backdrop-blur-xl">
      <div className="grid grid-cols-12 gap-3 border-b border-white/5 px-4 py-2.5 text-[10px] uppercase tracking-widest text-white/40">
        <div className="col-span-1">#</div>
        <div className="col-span-4">Service</div>
        <div className="col-span-2">Link</div>
        <div className="col-span-1 text-right">Qty</div>
        <div className="col-span-1 text-right">Charge</div>
        <div className="col-span-2 text-center">Status</div>
        <div className="col-span-1 text-right">Created</div>
      </div>

      {orders.map((o) => {
        const styles = STATUS_STYLES[o.status];
        return (
          <div
            key={o.id}
            className="grid grid-cols-12 items-center gap-3 border-b border-white/5 px-4 py-3 text-xs transition hover:bg-white/[0.02] last:border-b-0"
          >
            <div className="col-span-1 font-mono text-white/40">#{o.id.slice(0, 6)}</div>
            <div className="col-span-4 truncate text-white" title={o.serviceName}>{o.serviceName}</div>
            <a
              href={o.link}
              target="_blank"
              rel="noreferrer"
              className="col-span-2 truncate text-sky-300/80 hover:text-sky-300 hover:underline"
              title={o.link}
            >
              {o.link.replace(/^https?:\/\//, '')}
            </a>
            <div className="col-span-1 text-right font-mono text-white">{o.quantity.toLocaleString()}</div>
            <div className="col-span-1 text-right font-mono text-emerald-300">${Number(o.charge).toFixed(4)}</div>
            <div className="col-span-2 flex justify-center">
              <span className={clsx('inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 font-medium', styles.bg, styles.fg)}>
                <span className={clsx('h-1.5 w-1.5 rounded-full', styles.dot)} />
                {o.status.replace('_', ' ')}
              </span>
            </div>
            <div className="col-span-1 text-right font-mono text-white/50">
              {new Date(o.createdAt).toLocaleDateString()}
            </div>
          </div>
        );
      })}
    </div>
  );
}
