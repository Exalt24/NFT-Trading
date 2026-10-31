import { data, Form, Link, useNavigation } from 'react-router';
import type { Route } from './+types/nft';
import { NftImage } from '~/components/NftImage';
import { getActiveListings, getNft, parseTokenId, toRouteError } from '~/lib/api.server';
import { formatEth, shortAddress } from '~/lib/format';
import { countWatches, saveWatch, validateWatch } from '~/lib/watch.server';
import type { WatchErrors, WatchValues } from '~/lib/watch.server';

export function meta({ loaderData }: Route.MetaArgs) {
  const name = loaderData?.nft.metadata?.name;
  return [{ title: name ? `${name} | NFT Marketplace` : 'NFT | NFT Marketplace' }];
}

export async function loader({ params }: Route.LoaderArgs) {
  const tokenId = parseTokenId(params.tokenId);
  if (tokenId === null) throw data({ message: 'That is not a valid token id.' }, { status: 404 });

  try {
    const [nft, listings] = await Promise.all([getNft(tokenId), getActiveListings()]);
    const listing = listings.find(item => item.active && item.tokenId === tokenId) ?? null;
    return { nft, listing, watchCount: countWatches(tokenId) };
  } catch (error) {
    toRouteError(error, `NFT #${tokenId} does not exist.`);
  }
}

export type WatchActionResult =
  | { ok: true; saved: { email: string; maxPrice: string; created: boolean } }
  | { ok: false; errors: WatchErrors; values: WatchValues };

/** "Watch this NFT": validated on the server, so it behaves the same with or without client JavaScript. */
export async function action({ request, params }: Route.ActionArgs) {
  const tokenId = parseTokenId(params.tokenId);
  if (tokenId === null) throw data({ message: 'That is not a valid token id.' }, { status: 404 });

  const result = validateWatch(await request.formData());
  if (!result.ok) {
    return data<WatchActionResult>({ ok: false, errors: result.errors, values: result.values }, { status: 400 });
  }

  try {
    await getNft(tokenId);
  } catch (error) {
    toRouteError(error, `NFT #${tokenId} does not exist.`);
  }

  const { created } = saveWatch(tokenId, result.watch);
  return data<WatchActionResult>(
    { ok: true, saved: { email: result.watch.email, maxPrice: result.watch.maxPriceEth, created } },
    { status: 200 },
  );
}

const inputClass = 'w-full rounded border border-dark-border bg-dark-bg px-3 py-2 text-sm text-white';

export default function NftDetail({ loaderData, actionData }: Route.ComponentProps) {
  const { nft, listing, watchCount } = loaderData;
  const navigation = useNavigation();
  const submitting = navigation.state === 'submitting';
  const result = actionData as WatchActionResult | undefined;
  const errors = result && !result.ok ? result.errors : {};
  const values = result && !result.ok ? result.values : null;
  const name = nft.metadata?.name ?? `NFT #${nft.tokenId}`;

  return (
    <div>
      <Link to="/" className="text-sm text-slate-400 underline">
        Back to listings
      </Link>

      <div className="mt-4 grid gap-6 md:grid-cols-2">
        <NftImage uri={nft.metadata?.image} tokenId={nft.tokenId} className="aspect-square w-full rounded-lg" />

        <div>
          <h1 className="text-2xl font-bold text-white">{name}</h1>
          <p className="text-sm text-slate-400">Token #{nft.tokenId}</p>
          {nft.metadata?.description && <p className="mt-3 text-slate-300">{nft.metadata.description}</p>}

          <p className="mt-4 text-lg font-bold text-primary" data-testid="price">
            {listing ? `${formatEth(listing.price)} ETH` : 'Not listed for sale'}
          </p>

          <dl className="mt-4 grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-sm">
            <dt className="text-slate-400">Owner</dt>
            <dd className="text-slate-200">{shortAddress(nft.owner)}</dd>
            {typeof nft.royaltyAmount === 'number' && (
              <>
                <dt className="text-slate-400">Royalty</dt>
                <dd className="text-slate-200">{nft.royaltyAmount / 100}%</dd>
              </>
            )}
          </dl>

          {nft.metadata?.attributes && nft.metadata.attributes.length > 0 && (
            <ul className="mt-4 flex flex-wrap gap-2">
              {nft.metadata.attributes.map(attribute => (
                <li
                  key={attribute.trait_type}
                  className="rounded border border-dark-border bg-dark-card px-2 py-1 text-xs text-slate-300"
                >
                  {attribute.trait_type}: {String(attribute.value)}
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>

      <section className="mt-8 max-w-md rounded-lg border border-dark-border bg-dark-card p-4" aria-labelledby="watch-heading">
        <h2 id="watch-heading" className="font-semibold text-white">
          Watch this NFT
        </h2>
        <p className="mt-1 text-xs text-slate-400">
          Leave your email and the price you would pay. This client keeps the alert in its server memory and sends no
          email.
          {watchCount > 0 && ` ${watchCount} alert${watchCount === 1 ? '' : 's'} saved since the server started.`}
        </p>

        {result?.ok && (
          <p role="status" data-testid="watch-saved" className="mt-3 rounded bg-success/15 px-3 py-2 text-sm text-success">
            {result.saved.created ? 'Alert saved' : 'Alert updated'} for {result.saved.email} at {result.saved.maxPrice} ETH or
            less.
          </p>
        )}

        <Form method="post" noValidate className="mt-3 grid gap-3">
          <label className="text-xs text-slate-400">
            Email
            <input
              name="email"
              type="email"
              autoComplete="email"
              defaultValue={values?.email ?? ''}
              aria-invalid={errors.email ? true : undefined}
              aria-describedby={errors.email ? 'email-error' : undefined}
              className={`${inputClass} mt-1`}
            />
            {errors.email && (
              <span id="email-error" role="alert" className="mt-1 block text-danger">
                {errors.email}
              </span>
            )}
          </label>
          <label className="text-xs text-slate-400">
            Alert me at or below (ETH)
            <input
              name="maxPrice"
              inputMode="decimal"
              defaultValue={values?.maxPrice ?? ''}
              aria-invalid={errors.maxPrice ? true : undefined}
              aria-describedby={errors.maxPrice ? 'price-error' : undefined}
              className={`${inputClass} mt-1`}
            />
            {errors.maxPrice && (
              <span id="price-error" role="alert" className="mt-1 block text-danger">
                {errors.maxPrice}
              </span>
            )}
          </label>
          <button
            type="submit"
            disabled={submitting}
            className="rounded bg-primary px-4 py-2 text-sm font-semibold text-white disabled:opacity-60"
          >
            {submitting ? 'Saving...' : 'Watch this NFT'}
          </button>
        </Form>
      </section>
    </div>
  );
}
