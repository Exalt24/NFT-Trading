import { data } from 'react-router';
import type { Listing, ListingCard, NFT } from './types';

const DEFAULT_API_URL = 'http://localhost:4001/api';
const REQUEST_TIMEOUT_MS = 5000;

/** A failed backend call. `status` is the backend's own status, or 503 when it could not be reached at all. */
export class ApiError extends Error {
  readonly status: number;

  constructor(status: number, message: string) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
  }
}

export function apiBase(): string {
  return (process.env.API_URL || DEFAULT_API_URL).replace(/\/+$/, '');
}

/**
 * Convert snake_case keys to camelCase, but keep the ERC-721 attribute keys (trait_type, value) as they are.
 * Same rule as marketplace-frontend/src/services/api.ts.
 */
export function toCamelCase(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(toCamelCase);
  if (value !== null && typeof value === 'object') {
    const source = value as Record<string, unknown>;
    const isAttribute = 'trait_type' in source && 'value' in source;
    const out: Record<string, unknown> = {};
    for (const [key, item] of Object.entries(source)) {
      const camel = isAttribute && (key === 'trait_type' || key === 'value')
        ? key
        : key.replace(/_([a-z])/g, (_, letter: string) => letter.toUpperCase());
      out[camel] = toCamelCase(item);
    }
    return out;
  }
  return value;
}

async function get<T>(path: string): Promise<T> {
  let response: Response;
  try {
    response = await fetch(`${apiBase()}${path}`, { signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS) });
  } catch {
    throw new ApiError(503, 'The marketplace backend is not reachable');
  }
  if (!response.ok) {
    throw new ApiError(response.status, `The backend answered ${response.status}`);
  }
  try {
    return toCamelCase(await response.json()) as T;
  } catch {
    throw new ApiError(502, 'The backend sent a body that is not JSON');
  }
}

export function getActiveListings(): Promise<Listing[]> {
  return get<Listing[]>('/marketplace/listings');
}

export function getNft(tokenId: number): Promise<NFT> {
  return get<NFT>(`/nft/${tokenId}`);
}

/** Active listings with their NFTs. The listings call must work; a failed NFT call only leaves that card without a name. */
export async function getListingCards(): Promise<ListingCard[]> {
  const listings = (await getActiveListings()).filter(listing => listing.active);
  const nfts = await Promise.allSettled(listings.map(listing => getNft(listing.tokenId)));
  return listings.map((listing, index) => {
    const result = nfts[index];
    return { listing, nft: result?.status === 'fulfilled' ? result.value : null };
  });
}

/** Turn a backend failure into a thrown route response, so the root ErrorBoundary renders it with the right status. */
export function toRouteError(error: unknown, notFoundMessage = 'Not found'): never {
  if (error instanceof ApiError) {
    if (error.status === 404) throw data({ message: notFoundMessage }, { status: 404 });
    if (error.status === 503) {
      throw data({ message: 'The marketplace backend is not reachable. Start the Docker stack and reload.' }, { status: 503 });
    }
    throw data({ message: 'The marketplace backend returned an error. Try again in a moment.' }, { status: 502 });
  }
  throw error;
}

/** A token id is a plain non-negative integer in the URL. "12abc", "-1" and "1e3" are 404s, not backend calls. */
export function parseTokenId(raw: string | undefined): number | null {
  if (!raw || !/^[0-9]{1,9}$/.test(raw)) return null;
  return Number(raw);
}
