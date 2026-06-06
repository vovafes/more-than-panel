import { Topbar } from '@/components/Topbar';
import { ApiKeyCard } from '@/components/ApiKeyCard';
import { getSessionUser } from '@/lib/auth';
import { formatUsd } from '@/lib/format';

const ENDPOINTS = [
  { action: 'services',      params: '—',                                       desc: 'List the full catalog.' },
  { action: 'balance',       params: '—',                                       desc: 'Return current wallet balance.' },
  { action: 'add',           params: 'service, link, quantity',                 desc: 'Place an order. Returns { order }.' },
  { action: 'status',        params: 'order',                                   desc: 'Status of one order.' },
  { action: 'status (multi)',params: 'orders=1,2,3 (comma-separated)',          desc: 'Status of up to 100 orders.' },
];

export default async function ApiDocsPage() {
  const user = await getSessionUser();
  const balance = user ? formatUsd(user.balance) : '0.00';

  return (
    <>
      <Topbar title="API" subtitle="Reseller endpoint compatible with the SMM standard." balance={balance} />

      <div className="space-y-4">
        <section className="rounded-2xl border border-white/10 bg-gradient-to-br from-white/[0.04] to-white/[0.01] p-6 backdrop-blur-xl">
          <h2 className="mb-1 text-sm font-semibold uppercase tracking-widest text-white/40">Your API key</h2>
          <p className="mb-3 text-xs text-white/50">
            Treat this like a password. Rotate it from this page if it leaks.
          </p>
          {user && <ApiKeyCard apiKey={user.apiKey} />}
        </section>

        <section className="rounded-2xl border border-white/10 bg-white/[0.02] p-6 backdrop-blur-xl">
          <h2 className="mb-3 text-sm font-semibold uppercase tracking-widest text-white/40">Endpoint</h2>
          <div className="rounded-xl border border-white/10 bg-black/40 p-4 font-mono text-xs text-white/80">
            <span className="text-emerald-300">POST</span> https://your-panel.com/api/v2
          </div>

          <h3 className="mt-6 mb-2 text-xs font-semibold uppercase tracking-widest text-white/40">Actions</h3>
          <div className="overflow-hidden rounded-xl border border-white/5">
            <div className="grid grid-cols-12 gap-3 border-b border-white/5 bg-white/[0.02] px-3 py-2 text-[10px] uppercase tracking-widest text-white/40">
              <div className="col-span-3">Action</div>
              <div className="col-span-4">Params</div>
              <div className="col-span-5">Description</div>
            </div>
            {ENDPOINTS.map((e) => (
              <div key={e.action} className="grid grid-cols-12 gap-3 border-b border-white/5 px-3 py-2 text-xs last:border-b-0">
                <code className="col-span-3 font-mono text-sky-300">{e.action}</code>
                <code className="col-span-4 font-mono text-white/70">{e.params}</code>
                <div className="col-span-5 text-white/60">{e.desc}</div>
              </div>
            ))}
          </div>
        </section>

        <section className="rounded-2xl border border-white/10 bg-white/[0.02] p-6 backdrop-blur-xl">
          <h2 className="mb-3 text-sm font-semibold uppercase tracking-widest text-white/40">Example — place an order</h2>
          <pre className="overflow-x-auto rounded-xl border border-white/10 bg-black/40 p-4 font-mono text-xs leading-relaxed text-white/80">
{`curl -X POST https://your-panel.com/api/v2 \\
  -d 'key=${user?.apiKey ?? 'YOUR_API_KEY'}' \\
  -d 'action=add' \\
  -d 'service=42' \\
  -d 'link=https://instagram.com/example' \\
  -d 'quantity=1000'`}
          </pre>
        </section>
      </div>
    </>
  );
}
