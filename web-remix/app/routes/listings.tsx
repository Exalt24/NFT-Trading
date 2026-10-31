import { Form, Link, useNavigation } from 'react-router';
import type { Route } from './+types/listings';
import { NftImage } from '~/components/NftImage';
import { getListingCards, toRouteError } from '~/lib/api.server';
import { formatEth, shortAddress } from '~/lib/format';
import { applyFilters, readFilters, SORT_OPTIONS } from '~/lib/listings';

export function meta(_: Route.MetaArgs) {
  return [{ title: 'Listings | NFT Marketplace' }];
}

/**
 * The search text, the price range and the sort all live in the URL (?q=&min=&max=&sort=), and the filter form is a
 * plain GET form, so the page filters without any client JavaScript.
 */
export async function loader({ request }: Route.LoaderArgs) {
  const { filters, errors } = readFilters(new URL(request.url).searchParams);

  let cards;
  try {
    cards = await getListingCards();
  } catch (error) {
    toRouteError(error);
  }

  return { cards: applyFilters(cards, filters, errors), total: cards.length, filters, errors };
}

const SORT_LABELS: Record<(typeof SORT_OPTIONS)[number], string> = {
  recent: 'Newest first',
  'price-asc': 'Price, low to high',
  'price-desc': 'Price, high to low',
};

const inputClass = 'w-full rounded border border-dark-border bg-dark-bg px-3 py-2 text-sm text-white';

export default function Listings({ loaderData }: Route.ComponentProps) {
  const { cards, total, filters, errors } = loaderData;
  const navigation = useNavigation();
  const searching = navigation.state === 'loading' && navigation.location?.pathname === '/';

  return (
    <div>
      <h1 className="text-2xl font-bold text-white">Listings</h1>
      <p className="mt-1 text-sm text-slate-400">NFTs for sale right now, read from the marketplace backend.</p>

      <Form
        method="get"
        role="search"
        key={`${filters.q}|${filters.min}|${filters.max}|${filters.sort}`}
        className="mt-5 grid gap-3 rounded-lg border border-dark-border bg-dark-card p-4 sm:grid-cols-2 lg:grid-cols-[2fr_1fr_1fr_1fr_auto]"
      >
        <label className="text-xs text-slate-400">
          Search by name, token id or seller
          <input name="q" type="search" defaultValue={filters.q} className={`${inputClass} mt-1`} />
        </label>
        <label className="text-xs text-slate-400">
          Min price (ETH)
          <input
            name="min"
            inputMode="decimal"
            defaultValue={filters.min}
            aria-invalid={errors.min ? true : undefined}
            aria-describedby={errors.min ? 'min-error' : undefined}
            className={`${inputClass} mt-1`}
          />
          {errors.min && (
            <span id="min-error" role="alert" className="mt-1 block text-danger">
              {errors.min}
            </span>
          )}
        </label>
        <label className="text-xs text-slate-400">
          Max price (ETH)
          <input
            name="max"
            inputMode="decimal"
            defaultValue={filters.max}
            aria-invalid={errors.max ? true : undefined}
            aria-describedby={errors.max ? 'max-error' : undefined}
            className={`${inputClass} mt-1`}
          />
          {errors.max && (
            <span id="max-error" role="alert" className="mt-1 block text-danger">
              {errors.max}
            </span>
          )}
        </label>
        <label className="text-xs text-slate-400">
          Sort
          <select name="sort" defaultValue={filters.sort} className={`${inputClass} mt-1`}>
            {SORT_OPTIONS.map(option => (
              <option key={option} value={option}>
                {SORT_LABELS[option]}
              </option>
            ))}
          </select>
        </label>
        <div className="flex items-end gap-2">
          <button type="submit" className="rounded bg-primary px-4 py-2 text-sm font-semibold text-white">
            {searching ? 'Searching...' : 'Search'}
          </button>
          <Link to="/" className="px-2 py-2 text-sm text-slate-400 underline">
            Clear
          </Link>
        </div>
      </Form>

      <p className="mt-4 text-sm text-slate-400" aria-live="polite">
        Showing {cards.length} of {total} listings
      </p>

      {cards.length === 0 ? (
        <p className="mt-6 rounded-lg border border-dark-border bg-dark-card p-6 text-slate-300">
          {total === 0
            ? 'Nothing is listed yet. Run scripts/seed-demo.ts to fill the local marketplace.'
            : 'No listing matches these filters.'}
        </p>
      ) : (
        <ul className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {cards.map(({ listing, nft }) => (
            <li key={listing.id} className="overflow-hidden rounded-lg border border-dark-border bg-dark-card">
              <Link to={`/nft/${listing.tokenId}`} prefetch="intent" className="block">
                <NftImage uri={nft?.metadata?.image} tokenId={listing.tokenId} className="h-48 w-full" />
                <div className="p-4">
                  <h2 className="font-semibold text-white">{nft?.metadata?.name ?? `NFT #${listing.tokenId}`}</h2>
                  <p className="text-xs text-slate-400">
                    #{listing.tokenId} by {shortAddress(listing.seller)}
                  </p>
                  <p className="mt-2 text-lg font-bold text-primary">{formatEth(listing.price)} ETH</p>
                </div>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
