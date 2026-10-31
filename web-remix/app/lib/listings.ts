import { parseEth } from './format';
import type { ListingCard } from './types';

export const SORT_OPTIONS = ['recent', 'price-asc', 'price-desc'] as const;
export type SortKey = (typeof SORT_OPTIONS)[number];

export interface RawFilters {
  q: string;
  min: string;
  max: string;
  sort: SortKey;
}

export interface FilterErrors {
  min?: string;
  max?: string;
}

const MAX_QUERY_LENGTH = 80;

/** Read the filters from the URL. Nothing here throws: bad values come back as messages and are not applied. */
export function readFilters(params: URLSearchParams): { filters: RawFilters; errors: FilterErrors } {
  const sortParam = params.get('sort') ?? '';
  const filters: RawFilters = {
    q: (params.get('q') ?? '').trim().slice(0, MAX_QUERY_LENGTH),
    min: (params.get('min') ?? '').trim(),
    max: (params.get('max') ?? '').trim(),
    sort: (SORT_OPTIONS as readonly string[]).includes(sortParam) ? (sortParam as SortKey) : 'recent',
  };

  const errors: FilterErrors = {};
  const min = filters.min === '' ? null : parseEth(filters.min);
  const max = filters.max === '' ? null : parseEth(filters.max);
  if (filters.min !== '' && min === null) errors.min = 'Enter a price in ETH, for example 0.5';
  if (filters.max !== '' && max === null) errors.max = 'Enter a price in ETH, for example 2';
  if (min !== null && max !== null && min > max) errors.max = 'Max price must be at least the min price';
  return { filters, errors };
}

function matchesQuery(card: ListingCard, query: string): boolean {
  const needle = query.toLowerCase().replace(/^#/, '');
  const name = card.nft?.metadata?.name?.toLowerCase() ?? '';
  return (
    name.includes(needle) ||
    String(card.listing.tokenId) === needle ||
    // A seller address only matches a query that looks like one, so "7" finds token 7 and not every address holding a 7.
    (needle.startsWith('0x') && card.listing.seller.toLowerCase().includes(needle))
  );
}

/** Apply the search text and the price range, then sort. A price bound that failed validation is skipped, not guessed at. */
export function applyFilters(cards: ListingCard[], filters: RawFilters, errors: FilterErrors): ListingCard[] {
  const priceOk = !errors.min && !errors.max;
  const min = priceOk && filters.min !== '' ? parseEth(filters.min) : null;
  const max = priceOk && filters.max !== '' ? parseEth(filters.max) : null;

  const kept = cards.filter(card => {
    if (filters.q !== '' && !matchesQuery(card, filters.q)) return false;
    const price = BigInt(card.listing.price);
    if (min !== null && price < min) return false;
    if (max !== null && price > max) return false;
    return true;
  });

  const byRecent = (a: ListingCard, b: ListingCard) => b.listing.tokenId - a.listing.tokenId;
  const byPrice = (a: ListingCard, b: ListingCard) => {
    const diff = BigInt(a.listing.price) - BigInt(b.listing.price);
    return diff === 0n ? byRecent(a, b) : diff < 0n ? -1 : 1;
  };
  if (filters.sort === 'price-asc') return kept.sort(byPrice);
  if (filters.sort === 'price-desc') return kept.sort((a, b) => byPrice(b, a));
  return kept.sort(byRecent);
}
