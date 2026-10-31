import { mock } from 'node:test';

const BASE = 'http://backend.test/api';

export type Reply = { status?: number; body?: unknown; down?: true; text?: string };

/** The wei string for a price in ETH. Only used to build fixtures, so plain number maths is enough. */
export const eth = (value: number): string => BigInt(Math.round(value * 1e6)) * 10n ** 12n + '';

export function snakeNft(tokenId: number, name: string, extra: Record<string, unknown> = {}) {
  return {
    token_id: tokenId,
    owner: '0xf39fd6e51aad88f6f4ce6ab8827279cfffb92266',
    metadata: {
      name,
      description: `${name} description`,
      image: 'data:image/svg+xml;utf8,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%2F%3E',
      attributes: [{ trait_type: 'Rarity', value: 'Epic' }],
    },
    royalty_amount: 250,
    ...extra,
  };
}

export function snakeListing(id: number, tokenId: number, priceEth: number, active = true) {
  return {
    id,
    nft_contract: '0x5fbdb2315678afecb367f032d93f642f64180aa3',
    token_id: tokenId,
    seller: '0xf39fd6e51aad88f6f4ce6ab8827279cfffb92266',
    price: eth(priceEth),
    active,
    listed_at: '2026-10-31T06:20:29.000Z',
  };
}

/**
 * Replace fetch with a fake backend. `routes` maps an API path (after /api) to a reply; an unlisted path answers 404.
 * Returns the paths that were asked for, so a test can prove a bad request never reached the backend.
 */
export function mockBackend(routes: Record<string, Reply>): string[] {
  process.env.API_URL = BASE;
  const asked: string[] = [];
  mock.method(globalThis, 'fetch', async (input: string | URL | Request) => {
    const url = String(input);
    const path = url.startsWith(BASE) ? url.slice(BASE.length) : url;
    asked.push(path);
    const reply = routes[path];
    if (reply?.down) throw new TypeError('fetch failed');
    if (!reply) return new Response(JSON.stringify({ error: 'not found' }), { status: 404 });
    const body = reply.text ?? JSON.stringify(reply.body ?? {});
    return new Response(body, { status: reply.status ?? 200, headers: { 'content-type': 'application/json' } });
  });
  return asked;
}

export function restoreBackend(): void {
  mock.restoreAll();
}

/** Run a loader or action that is expected to throw a React Router `data()` response, and return its status and body. */
export async function thrownResponse(run: () => Promise<unknown>): Promise<{ status: number; data: unknown }> {
  try {
    await run();
  } catch (error) {
    const thrown = error as { type?: string; init?: { status?: number }; data?: unknown };
    if (thrown?.type === 'DataWithResponseInit') return { status: thrown.init?.status ?? 200, data: thrown.data };
    throw error;
  }
  throw new Error('expected the call to throw a response, but it returned');
}

/** What a route module's `data(body, { status })` return looks like once unwrapped. */
export function unwrapData<T>(result: unknown): { status: number; data: T } {
  const value = result as { type?: string; init?: { status?: number }; data: T };
  if (value?.type !== 'DataWithResponseInit') throw new Error('expected a data() response');
  return { status: value.init?.status ?? 200, data: value.data };
}

export function loaderArgs(url: string, params: Record<string, string> = {}): never {
  return { request: new Request(url), params, context: {} } as never;
}

export function postArgs(url: string, fields: Record<string, string>, params: Record<string, string> = {}): never {
  const body = new URLSearchParams(fields);
  const request = new Request(url, { method: 'POST', body, headers: { 'content-type': 'application/x-www-form-urlencoded' } });
  return { request, params, context: {} } as never;
}
