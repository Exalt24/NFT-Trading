import { parseEth } from './format';

/**
 * A "watch this NFT" alert: an email and the price at or below which the person wants to hear about the NFT.
 * The backend has no endpoint for this, so the web client keeps alerts in the memory of its own server process.
 * Nothing is persisted and no email is sent.
 */
export interface Watch {
  tokenId: number;
  email: string;
  maxPriceEth: string;
  maxPriceWei: bigint;
}

export interface WatchErrors {
  email?: string;
  maxPrice?: string;
}

export interface WatchValues {
  email: string;
  maxPrice: string;
}

const EMAIL_PATTERN = /^[^\s@]{1,64}@[^\s@.]+(\.[^\s@.]+)*\.[^\s@.]{2,}$/;
const MAX_EMAIL_LENGTH = 254;
const MAX_WATCH_WEI = 1_000_000n * 10n ** 18n;

export function validateWatch(
  form: FormData,
): { ok: true; watch: Omit<Watch, 'tokenId'> } | { ok: false; errors: WatchErrors; values: WatchValues } {
  const email = String(form.get('email') ?? '').trim();
  const maxPrice = String(form.get('maxPrice') ?? '').trim();
  const errors: WatchErrors = {};

  if (email === '') errors.email = 'Enter your email address';
  else if (email.length > MAX_EMAIL_LENGTH || !EMAIL_PATTERN.test(email)) errors.email = 'That does not look like an email address';

  const wei = maxPrice === '' ? null : parseEth(maxPrice);
  if (maxPrice === '') errors.maxPrice = 'Enter the price in ETH';
  else if (wei === null) errors.maxPrice = 'Enter a price in ETH, for example 0.5';
  else if (wei === 0n) errors.maxPrice = 'The price must be more than 0';
  else if (wei > MAX_WATCH_WEI) errors.maxPrice = 'The price must be 1000000 ETH or less';

  if (Object.keys(errors).length > 0 || wei === null) return { ok: false, errors, values: { email, maxPrice } };
  return { ok: true, watch: { email: email.toLowerCase(), maxPriceEth: maxPrice, maxPriceWei: wei } };
}

const watches = new Map<string, Watch>();

/** One alert per email and token: saving again replaces the price. Returns whether it was new. */
export function saveWatch(tokenId: number, watch: Omit<Watch, 'tokenId'>): { created: boolean } {
  const key = `${tokenId}:${watch.email}`;
  const created = !watches.has(key);
  watches.set(key, { tokenId, ...watch });
  return { created };
}

export function countWatches(tokenId: number): number {
  let count = 0;
  for (const watch of watches.values()) if (watch.tokenId === tokenId) count++;
  return count;
}

export function resetWatches(): void {
  watches.clear();
}
