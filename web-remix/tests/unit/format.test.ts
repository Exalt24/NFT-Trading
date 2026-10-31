import { test } from 'node:test';
import assert from 'node:assert/strict';
import { formatEth, imageSrc, parseEth, shortAddress } from '../../app/lib/format';
import { parseTokenId, toCamelCase } from '../../app/lib/api.server';

test('formatEth turns wei strings into short ETH amounts', () => {
  assert.equal(formatEth('150000000000000000'), '0.15');
  assert.equal(formatEth('2000000000000000000'), '2');
  assert.equal(formatEth('1500000000000000000'), '1.5');
  assert.equal(formatEth('1'), '<0.0001');
  assert.equal(formatEth('0'), '0');
});

test('formatEth reads bad input as 0 instead of throwing', () => {
  assert.equal(formatEth(''), '0');
  assert.equal(formatEth(null), '0');
  assert.equal(formatEth('abc'), '0');
  assert.equal(formatEth('-5'), '0');
});

test('formatEth stays exact above the range of a double (10 ETH is not below 9 ETH)', () => {
  assert.equal(formatEth('123456789012345678901234567890'), '123456789012.3456');
});

test('parseEth accepts plain decimals and rejects everything a number parser would let through', () => {
  assert.equal(parseEth('0.5'), 500000000000000000n);
  assert.equal(parseEth('2'), 2000000000000000000n);
  assert.equal(parseEth(' 1.25 '), 1250000000000000000n);
  assert.equal(parseEth('0.000000000000000001'), 1n);
  for (const bad of ['', 'abc', '-1', '+1', '1e3', '0x10', '5abc', '1.', '.5', '1.0000000000000000001', '1,5', '9999999999999']) {
    assert.equal(parseEth(bad), null, `"${bad}" should be rejected`);
  }
});

test('imageSrc passes inline images, http(s) and ipfs, and refuses anything that could run script', () => {
  assert.equal(imageSrc('data:image/svg+xml;utf8,%3Csvg%2F%3E'), 'data:image/svg+xml;utf8,%3Csvg%2F%3E');
  assert.equal(imageSrc('https://example.com/a.png'), 'https://example.com/a.png');
  assert.equal(imageSrc('ipfs://bafy123/1.png'), 'https://ipfs.io/ipfs/bafy123/1.png');
  assert.equal(imageSrc('javascript:alert(1)'), null);
  assert.equal(imageSrc('data:text/html,<script>alert(1)</script>'), null);
  assert.equal(imageSrc(undefined), null);
});

test('shortAddress shortens a long address and leaves a short one alone', () => {
  assert.equal(shortAddress('0xf39fd6e51aad88f6f4ce6ab8827279cfffb92266'), '0xf39f...2266');
  assert.equal(shortAddress('0x12'), '0x12');
});

test('parseTokenId accepts plain integers only', () => {
  assert.equal(parseTokenId('7'), 7);
  assert.equal(parseTokenId('0'), 0);
  for (const bad of [undefined, '', 'abc', '12abc', '-1', '1e3', '1.5', '0x10', '1234567890']) {
    assert.equal(parseTokenId(bad), null, `${String(bad)} should be rejected`);
  }
});

test('toCamelCase converts keys but keeps the ERC-721 attribute keys', () => {
  const out = toCamelCase({ token_id: 1, metadata: { attributes: [{ trait_type: 'Rarity', value: 'Epic' }] } });
  assert.deepEqual(out, { tokenId: 1, metadata: { attributes: [{ trait_type: 'Rarity', value: 'Epic' }] } });
});
