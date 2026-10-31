import { afterEach, describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { loader } from '../../app/routes/listings';
import { applyFilters, readFilters } from '../../app/lib/listings';
import type { ListingCard } from '../../app/lib/types';
import { eth, loaderArgs, mockBackend, restoreBackend, snakeListing, snakeNft, thrownResponse, type Reply } from './helpers';

afterEach(restoreBackend);

const fullBackend = (): Record<string, Reply> => ({
  '/marketplace/listings': {
    body: [
      snakeListing(8, 8, 0.3),
      snakeListing(7, 7, 2),
      snakeListing(5, 5, 1),
      snakeListing(4, 4, 0.75),
      snakeListing(2, 2, 0.25),
      snakeListing(9, 9, 0.5, false),
    ],
  },
  '/nft/8': { body: snakeNft(8, 'Solar Flare') },
  '/nft/7': { body: snakeNft(7, 'Crystal Bloom') },
  '/nft/5': { body: snakeNft(5, 'Ember Crown') },
  '/nft/4': { body: snakeNft(4, 'Iron Tide') },
  '/nft/2': { body: snakeNft(2, 'Abyssal Wave') },
});

const tokens = (result: Awaited<ReturnType<typeof loader>>) => result.cards.map(card => card.listing.tokenId);

describe('listings loader', () => {
  test('returns the active listings joined to their NFTs, newest first, and skips inactive ones', async () => {
    mockBackend(fullBackend());
    const result = await loader(loaderArgs('http://web.test/'));
    assert.deepEqual(tokens(result), [8, 7, 5, 4, 2]);
    assert.equal(result.total, 5);
    assert.equal(result.cards[0]?.nft?.metadata?.name, 'Solar Flare');
    assert.equal(result.cards[0]?.listing.tokenId, 8);
    assert.deepEqual(result.errors, {});
  });

  test('the search text filters by name, and by token id with or without a #', async () => {
    mockBackend(fullBackend());
    assert.deepEqual(tokens(await loader(loaderArgs('http://web.test/?q=wave'))), [2]);
    assert.deepEqual(tokens(await loader(loaderArgs('http://web.test/?q=%237'))), [7]);
    assert.deepEqual(tokens(await loader(loaderArgs('http://web.test/?q=nothing-matches'))), []);
  });

  test('the price range is read in ETH and keeps both ends', async () => {
    mockBackend(fullBackend());
    assert.deepEqual(tokens(await loader(loaderArgs('http://web.test/?min=0.3&max=1'))), [8, 5, 4]);
    assert.deepEqual(tokens(await loader(loaderArgs('http://web.test/?min=1'))), [7, 5]);
    assert.deepEqual(tokens(await loader(loaderArgs('http://web.test/?max=0.25'))), [2]);
  });

  test('the sort option orders by price as a number', async () => {
    mockBackend(fullBackend());
    assert.deepEqual(tokens(await loader(loaderArgs('http://web.test/?sort=price-asc'))), [2, 8, 4, 5, 7]);
    assert.deepEqual(tokens(await loader(loaderArgs('http://web.test/?sort=price-desc'))), [7, 5, 4, 8, 2]);
    assert.deepEqual(tokens(await loader(loaderArgs('http://web.test/?sort=bogus'))), [8, 7, 5, 4, 2]);
  });

  test('a bad price is reported and not applied, the page still answers 200 with every listing', async () => {
    mockBackend(fullBackend());
    const result = await loader(loaderArgs('http://web.test/?min=abc&max=1e3'));
    assert.match(result.errors.min ?? '', /price in ETH/);
    assert.match(result.errors.max ?? '', /price in ETH/);
    assert.equal(result.cards.length, 5);
  });

  test('a min above the max is reported and neither bound is applied', async () => {
    mockBackend(fullBackend());
    const result = await loader(loaderArgs('http://web.test/?min=2&max=1'));
    assert.equal(result.errors.max, 'Max price must be at least the min price');
    assert.equal(result.cards.length, 5);
  });

  test('one NFT that fails to load leaves its card without a name instead of failing the page', async () => {
    const routes = fullBackend();
    routes['/nft/5'] = { status: 500, body: { error: 'boom' } };
    mockBackend(routes);
    const result = await loader(loaderArgs('http://web.test/'));
    const broken = result.cards.find(card => card.listing.tokenId === 5);
    assert.equal(broken?.nft, null);
    assert.equal(result.cards.length, 5);
  });

  test('backend down throws a 503 response for the error boundary', async () => {
    mockBackend({ '/marketplace/listings': { down: true } });
    const thrown = await thrownResponse(() => loader(loaderArgs('http://web.test/')));
    assert.equal(thrown.status, 503);
    assert.match((thrown.data as { message: string }).message, /not reachable/);
  });

  test('a backend 500 throws a 502 response', async () => {
    mockBackend({ '/marketplace/listings': { status: 500, body: { error: 'Failed to retrieve listings' } } });
    const thrown = await thrownResponse(() => loader(loaderArgs('http://web.test/')));
    assert.equal(thrown.status, 502);
  });

  test('a backend body that is not JSON throws a 502 response', async () => {
    mockBackend({ '/marketplace/listings': { text: '<html>proxy error</html>' } });
    const thrown = await thrownResponse(() => loader(loaderArgs('http://web.test/')));
    assert.equal(thrown.status, 502);
  });
});

describe('filters', () => {
  const card = (tokenId: number, priceEth: number): ListingCard => ({
    listing: {
      id: tokenId,
      nftContract: '0x5fb',
      tokenId,
      seller: '0xabc',
      price: eth(priceEth),
      active: true,
      listedAt: null,
    },
    nft: null,
  });

  test('10 ETH is above 9 ETH (the compare is numeric, not text)', () => {
    const { filters, errors } = readFilters(new URLSearchParams('min=9.5&sort=price-asc'));
    const kept = applyFilters([card(1, 9), card(2, 10), card(3, 100)], filters, errors);
    assert.deepEqual(kept.map(item => item.listing.tokenId), [2, 3]);
  });

  test('the search text is capped so a huge query string stays cheap', () => {
    const { filters } = readFilters(new URLSearchParams({ q: 'x'.repeat(500) }));
    assert.equal(filters.q.length, 80);
  });
});
