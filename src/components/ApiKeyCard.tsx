'use client';

import { useState } from 'react';
import { Copy, Check, Eye, EyeOff } from 'lucide-react';
import { clsx } from 'clsx';

export function ApiKeyCard({ apiKey }: { apiKey: string }) {
  const [revealed, setRevealed] = useState(false);
  const [copied, setCopied]     = useState(false);

  const masked = `${apiKey.slice(0, 6)}${'•'.repeat(20)}${apiKey.slice(-4)}`;

  const copy = async () => {
    await navigator.clipboard.writeText(apiKey);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };

  return (
    <div className="flex items-center gap-2 rounded-xl border border-white/10 bg-white/[0.03] p-2">
      <code className="flex-1 font-mono text-sm text-white/80 select-all">
        {revealed ? apiKey : masked}
      </code>
      <button
        type="button"
        onClick={() => setRevealed((v) => !v)}
        className="rounded-md p-2 text-white/50 transition hover:bg-white/[0.06] hover:text-white"
        title={revealed ? 'Hide' : 'Reveal'}
      >
        {revealed ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
      </button>
      <button
        type="button"
        onClick={copy}
        className={clsx(
          'rounded-md p-2 transition',
          copied
            ? 'bg-emerald-400/15 text-emerald-300'
            : 'text-white/50 hover:bg-white/[0.06] hover:text-white',
        )}
        title="Copy"
      >
        {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
      </button>
    </div>
  );
}
