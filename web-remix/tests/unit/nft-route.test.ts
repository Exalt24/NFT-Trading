import { afterEach, beforeEach, describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { action, loader, type WatchActionResult } from '../../app/routes/nft';
import { resetWatches } from '../../app/lib/watch.server';
import { loaderArgs, mockBackend, postArgs, restoreBackend, snakeListing, snakeNft, thrownResponse, unwrapData } from './helpers';

beforeEach(resetWatches);
afterEach(restoreBackend);

const okBackend = () => ({
  '/nft/2': { body: snakeNft(2, 'Abyssal Wave') },
  '/nft/3': { body: snakeNft(3, 'Neural Core') },
  '/marketplace/listings': { body: [snakeListing(2, 2, 0.25)] },
});

const url = 'http://web.test/nft/2';
const params = { tokenId: '2' };
const good = { email: 'Ada@Example.com ', maxPrice: '0.2' };

describe('NFT detail loader', () => {
  test('returns the NFT with its active listing', async () => {
    mockBackend(okBackend());
    const result = await loader(loaderArgs(url, params));
    assert.equal(result?.nft.metadata?.name, 'Abyssal Wave');
    assert.equal(result?.listing?.price, '250000000000000000');
    assert.equal(result?.watchCount, 0);
  });

  test('an NFT that is not listed comes back with listing null', async () => {
    mockBackend(okBackend());
    const result = await loader(loaderArgs('http://web.test/nft/3', { tokenId: '3' }));
    assert.equal(result?.listing, null);
  });

  test('a token the backend does not know is a 404', async () => {
    mockBackend(okBackend());
    const thrown = await thrownResponse(() => loader(loaderArgs('http://web.test/nft/9999', { tokenId: '9999' })));
    assert.equal(thrown.status, 404);
    assert.match((thrown.data as { message: string }).message, /NFT #9999 does not exist/);
  });

  test('a token id that is not a plain integer is a 404 and never reaches the backend', async () => {
    const asked = mockBackend(okBackend());
    for (const bad of ['abc', '12abc', '-1', '1e3', '0x10']) {
      const thrown = await thrownResponse(() => loader(loaderArgs(`http://web.test/nft/${bad}`, { tokenId: bad })));
      assert.equal(thrown.status, 404, bad);
    }
    assert.deepEqual(asked, []);
  });

  test('backend down is a 503', async () => {
    mockBackend({ '/nft/2': { down: true }, '/marketplace/listings': { down: true } });
    const thrown = await thrownResponse(() => loader(loaderArgs(url, params)));
    assert.equal(thrown.status, 503);
  });

  test('a backend 500 is a 502, not a 404', async () => {
    mockBackend({ '/nft/2': { status: 500, body: { error: 'Failed to retrieve NFT' } }, '/marketplace/listings': { body: [] } });
    const thrown = await thrownResponse(() => loader(loaderArgs(url, params)));
    assert.equal(thrown.status, 502);
  });
});

describe('watch action', () => {
  test('good input saves the alert, trims and lower-cases the email, and answers 200', async () => {
    mockBackend(okBackend());
    const result = unwrapData<WatchActionResult>(await action(postArgs(url, good, params)));
    assert.equal(result.status, 200);
    assert.deepEqual(result.data, { ok: true, saved: { email: 'ada@example.com', maxPrice: '0.2', created: true } });
  });

  test('the same email on the same NFT updates the alert instead of adding a second one', async () => {
    mockBackend(okBackend());
    await action(postArgs(url, good, params));
    const again = unwrapData<WatchActionResult>(await action(postArgs(url, { email: 'ada@example.com', maxPrice: '0.1' }, params)));
    assert.equal(again.data.ok && again.data.saved.created, false);
    const loaded = await loader(loaderArgs(url, params));
    assert.equal(loaded?.watchCount, 1);
  });

  test('a bad email answers 400 with a field error and keeps what was typed', async () => {
    mockBackend(okBackend());
    const result = unwrapData<WatchActionResult>(await action(postArgs(url, { email: 'not-an-email', maxPrice: '0.2' }, params)));
    assert.equal(result.status, 400);
    assert.deepEqual(result.data, {
      ok: false,
      errors: { email: 'That does not look like an email address' },
      values: { email: 'not-an-email', maxPrice: '0.2' },
    });
  });

  test('a bad price answers 400 with a field error for each kind of bad price', async () => {
    mockBackend(okBackend());
    const cases: Array<[string, string]> = [
      ['', 'Enter the price in ETH'],
      ['abc', 'Enter a price in ETH, for example 0.5'],
      ['-1', 'Enter a price in ETH, for example 0.5'],
      ['1e3', 'Enter a price in ETH, for example 0.5'],
      ['0', 'The price must be more than 0'],
      ['0.000', 'The price must be more than 0'],
      ['1000001', 'The price must be 1000000 ETH or less'],
    ];
    for (const [maxPrice, message] of cases) {
      const result = unwrapData<WatchActionResult>(await action(postArgs(url, { email: 'ada@example.com', maxPrice }, params)));
      assert.equal(result.status, 400, maxPrice);
      assert.equal(!result.data.ok && result.data.errors.maxPrice, message, maxPrice);
    }
  });

  test('both fields empty report both errors at once', async () => {
    mockBackend(okBackend());
    const result = unwrapData<WatchActionResult>(await action(postArgs(url, {}, params)));
    assert.equal(result.status, 400);
    assert.deepEqual(result.data.ok ? null : Object.keys(result.data.errors).sort(), ['email', 'maxPrice']);
  });

  test('invalid input never reaches the backend', async () => {
    const asked = mockBackend(okBackend());
    await action(postArgs(url, { email: 'x', maxPrice: 'y' }, params));
    assert.deepEqual(asked, []);
  });

  test('an alert for an NFT that does not exist is a 404 and is not saved', async () => {
    mockBackend(okBackend());
    const thrown = await thrownResponse(() => action(postArgs('http://web.test/nft/9999', good, { tokenId: '9999' })));
    assert.equal(thrown.status, 404);
    mockBackend(okBackend());
    const loaded = await loader(loaderArgs(url, params));
    assert.equal(loaded?.watchCount, 0);
  });

  test('a token id that is not a plain integer is a 404', async () => {
    mockBackend(okBackend());
    const thrown = await thrownResponse(() => action(postArgs('http://web.test/nft/abc', good, { tokenId: 'abc' })));
    assert.equal(thrown.status, 404);
  });

  test('backend down while checking the NFT is a 503 and nothing is saved', async () => {
    mockBackend({ '/nft/2': { down: true } });
    const thrown = await thrownResponse(() => action(postArgs(url, good, params)));
    assert.equal(thrown.status, 503);
    restoreBackend();
    mockBackend(okBackend());
    const loaded = await loader(loaderArgs(url, params));
    assert.equal(loaded?.watchCount, 0);
  });
});
