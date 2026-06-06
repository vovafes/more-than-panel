// =============================================================================
//  SmmProviderService — SMM provider HTTP client (Morethanpanel-compatible)
// =============================================================================
//  The "standard SMM API" is form-encoded POST to a single endpoint, dispatched
//  by an `action` field. Responses are JSON but inconsistently shaped across
//  vendors — `services` may be an array OR an object, `multi-status` may be an
//  array OR keyed-by-id object, error fields are `error` | `Error` | `message`.
//  This file normalises all of that into strongly typed results.
// =============================================================================

import { z } from 'zod';

// ─── Public types ────────────────────────────────────────────────────────────

export interface ProviderConfig {
  apiUrl: string;
  apiKey: string;
  /** Per-request timeout. Default 15s. */
  timeoutMs?: number;
}

export interface RemoteService {
  id: string;            // provider-side service id (stringified)
  name: string;
  category: string | null;
  /** Price per 1000 units, USD. The SMM standard quotes rates per-1000. */
  rate: number;
  min: number;
  max: number;
  dripFeed: boolean;
  refill: boolean;
  cancel: boolean;
  type: string | null;   // "Default" | "Subscriptions" | "Custom Comments" | ...
}

export interface CreateOrderInput {
  serviceId: string | number;
  link: string;
  quantity: number;
  /** Optional drip-feed parameters supported by some providers. */
  runs?: number;
  interval?: number;
}

export type CreateOrderResult =
  | { ok: true; providerOrderId: string }
  | { ok: false; error: string };

export type ProviderOrderStatus =
  | 'Pending'
  | 'In progress'
  | 'Processing'
  | 'Completed'
  | 'Partial'
  | 'Canceled'
  | 'Unknown';

export interface StatusResult {
  providerOrderId: string;
  status: ProviderOrderStatus;
  startCount: number | null;
  remains: number | null;
  /** Some providers return an upstream charge for reconciliation. */
  charge: number | null;
}

// ─── Errors ──────────────────────────────────────────────────────────────────

export class ProviderError extends Error {
  constructor(
    message: string,
    readonly cause?: { httpStatus?: number; body?: string; providerError?: string },
  ) {
    super(message);
    this.name = 'ProviderError';
  }
}

export class ProviderTimeoutError extends ProviderError {
  constructor(timeoutMs: number) {
    super(`Provider request timed out after ${timeoutMs}ms`);
    this.name = 'ProviderTimeoutError';
  }
}

// ─── Response shapes (loose — vendors lie about types) ───────────────────────

const ServiceSchema = z.object({
  service: z.union([z.string(), z.number()]).optional(),
  id:      z.union([z.string(), z.number()]).optional(),
  name:    z.string().optional(),
  type:    z.string().optional(),
  category: z.string().optional(),
  rate:    z.union([z.string(), z.number()]).optional(),
  min:     z.union([z.string(), z.number()]).optional(),
  max:     z.union([z.string(), z.number()]).optional(),
  dripfeed: z.union([z.boolean(), z.number(), z.string()]).optional(),
  drip_feed: z.union([z.boolean(), z.number(), z.string()]).optional(),
  refill:  z.union([z.boolean(), z.number(), z.string()]).optional(),
  cancel:  z.union([z.boolean(), z.number(), z.string()]).optional(),
}).passthrough();

const StatusSchema = z.object({
  status:      z.string().optional(),
  start_count: z.union([z.string(), z.number()]).optional(),
  remains:     z.union([z.string(), z.number()]).optional(),
  charge:      z.union([z.string(), z.number()]).optional(),
  error:       z.string().optional(),
}).passthrough();

// ─── Helpers ─────────────────────────────────────────────────────────────────

const toNum = (v: unknown, fallback = 0): number => {
  if (typeof v === 'number' && Number.isFinite(v)) return v;
  if (typeof v === 'string') {
    const n = Number(v);
    return Number.isFinite(n) ? n : fallback;
  }
  return fallback;
};

const toBool = (v: unknown): boolean => {
  if (typeof v === 'boolean') return v;
  if (typeof v === 'number') return v !== 0;
  if (typeof v === 'string') return ['1', 'true', 'yes'].includes(v.toLowerCase());
  return false;
};

const normalizeStatus = (raw: string | undefined): ProviderOrderStatus => {
  if (!raw) return 'Unknown';
  const v = raw.trim().toLowerCase();
  if (v.includes('complet')) return 'Completed';
  if (v.includes('partial')) return 'Partial';
  if (v.includes('cancel') || v.includes('fail') || v.includes('reject')) return 'Canceled';
  if (v.includes('progress') || v === 'inprogress' || v === 'in_progress') return 'In progress';
  if (v.includes('process')) return 'Processing';
  if (v.includes('pending') || v.includes('await')) return 'Pending';
  return 'Unknown';
};

// ─── Service ─────────────────────────────────────────────────────────────────

export class SmmProviderService {
  private readonly cfg: Required<ProviderConfig>;

  constructor(cfg: ProviderConfig) {
    this.cfg = { timeoutMs: 15_000, ...cfg };
  }

  /** GET /services — full provider catalog. */
  async fetchServices(): Promise<RemoteService[]> {
    const json = await this.post({ action: 'services' });
    const list: unknown[] = Array.isArray(json)
      ? json
      : Array.isArray((json as any)?.services)
        ? (json as any).services
        : [];

    if (list.length === 0) {
      throw new ProviderError('Provider returned no services', { body: JSON.stringify(json).slice(0, 500) });
    }

    return list.map((raw) => {
      const s = ServiceSchema.parse(raw);
      return {
        id:       String(s.service ?? s.id ?? ''),
        name:     s.name ?? `Service ${s.service ?? s.id}`,
        category: s.category ?? null,
        rate:     toNum(s.rate),
        min:      toNum(s.min, 1),
        max:      toNum(s.max, 1_000_000),
        dripFeed: toBool(s.dripfeed ?? s.drip_feed),
        refill:   toBool(s.refill),
        cancel:   toBool(s.cancel),
        type:     s.type ?? null,
      };
    });
  }

  /** POST /add — create order at provider. */
  async createOrder(input: CreateOrderInput): Promise<CreateOrderResult> {
    const json = await this.post({
      action:   'add',
      service:  input.serviceId,
      link:     input.link,
      quantity: input.quantity,
      ...(input.runs ? { runs: input.runs } : {}),
      ...(input.interval ? { interval: input.interval } : {}),
    });

    const id = (json as any)?.order ?? (json as any)?.order_id ?? (json as any)?.id;
    if (id !== undefined && id !== null && String(id).length > 0) {
      return { ok: true, providerOrderId: String(id) };
    }

    const err = (json as any)?.error ?? (json as any)?.Error ?? (json as any)?.message ?? 'Unknown provider response';
    return { ok: false, error: String(err) };
  }

  /** POST /status — single order. */
  async checkStatus(providerOrderId: string): Promise<StatusResult> {
    const json = await this.post({ action: 'status', order: providerOrderId });
    const parsed = StatusSchema.parse(json);
    return {
      providerOrderId,
      status:     normalizeStatus(parsed.status),
      startCount: parsed.start_count != null ? toNum(parsed.start_count) : null,
      remains:    parsed.remains != null ? toNum(parsed.remains) : null,
      charge:     parsed.charge != null ? toNum(parsed.charge) : null,
    };
  }

  /** POST /multi-status — up to ~100 ids per call (provider-dependent). */
  async checkStatuses(providerOrderIds: string[]): Promise<StatusResult[]> {
    if (providerOrderIds.length === 0) return [];

    const json = await this.post({
      action: 'status',           // SMM convention: same action, plural input
      orders: providerOrderIds.join(','),
    });

    // Vendor A: array of { order, status, ... }
    if (Array.isArray(json)) {
      return json.map((raw): StatusResult => {
        const s = StatusSchema.parse(raw);
        const id = (raw as any).order ?? (raw as any).id ?? '';
        return {
          providerOrderId: String(id),
          status:     normalizeStatus(s.status),
          startCount: s.start_count != null ? toNum(s.start_count) : null,
          remains:    s.remains != null ? toNum(s.remains) : null,
          charge:     s.charge != null ? toNum(s.charge) : null,
        };
      });
    }

    // Vendor B: object keyed by order id → { status, start_count, remains }
    if (json && typeof json === 'object') {
      return Object.entries(json as Record<string, unknown>).map(([id, raw]): StatusResult => {
        const s = StatusSchema.parse(raw ?? {});
        return {
          providerOrderId: id,
          status:     normalizeStatus(s.status),
          startCount: s.start_count != null ? toNum(s.start_count) : null,
          remains:    s.remains != null ? toNum(s.remains) : null,
          charge:     s.charge != null ? toNum(s.charge) : null,
        };
      });
    }

    throw new ProviderError('Unexpected multi-status response', { body: JSON.stringify(json).slice(0, 500) });
  }

  // ─── Transport ─────────────────────────────────────────────────────────────

  private async post(params: Record<string, unknown>): Promise<unknown> {
    const body = new URLSearchParams();
    body.set('key', this.cfg.apiKey);
    for (const [k, v] of Object.entries(params)) {
      if (v !== undefined && v !== null) body.set(k, String(v));
    }

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.cfg.timeoutMs);

    let res: Response;
    try {
      res = await fetch(this.cfg.apiUrl, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded',
          'Accept': 'application/json',
        },
        body,
        signal: controller.signal,
        // Provider data is dynamic; never cache.
        cache: 'no-store',
      });
    } catch (e) {
      if ((e as Error).name === 'AbortError') throw new ProviderTimeoutError(this.cfg.timeoutMs);
      throw new ProviderError(`Network error: ${(e as Error).message}`);
    } finally {
      clearTimeout(timer);
    }

    const text = await res.text();
    if (!res.ok) {
      throw new ProviderError(`HTTP ${res.status}`, { httpStatus: res.status, body: text.slice(0, 500) });
    }

    try {
      return JSON.parse(text);
    } catch {
      throw new ProviderError('Provider returned non-JSON response', { body: text.slice(0, 500) });
    }
  }
}
