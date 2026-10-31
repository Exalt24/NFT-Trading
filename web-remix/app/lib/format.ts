const WEI_PER_ETH = 10n ** 18n;
const IPFS_GATEWAY = 'https://ipfs.io/ipfs/';
const PLAIN_ETH = /^([0-9]{1,12})(?:\.([0-9]{1,18}))?$/;

/** Wei (a decimal string) to a short ETH string: up to 4 decimals, trailing zeros dropped. Bad input reads as 0. */
export function formatEth(wei: string | null | undefined): string {
  if (!wei || !/^[0-9]+$/.test(wei)) return '0';
  const value = BigInt(wei);
  const whole = value / WEI_PER_ETH;
  const fraction = (value % WEI_PER_ETH).toString().padStart(18, '0').slice(0, 4).replace(/0+$/, '');
  if (value > 0n && whole === 0n && fraction === '') return '<0.0001';
  return fraction ? `${whole}.${fraction}` : `${whole}`;
}

/** "0.5" to wei, or null when it is not a plain decimal number of ETH (no signs, no exponents, at most 18 decimals). */
export function parseEth(input: string): bigint | null {
  const match = PLAIN_ETH.exec(input.trim());
  if (!match) return null;
  const whole = BigInt(match[1] ?? '0');
  const fraction = BigInt((match[2] ?? '').padEnd(18, '0') || '0');
  return whole * WEI_PER_ETH + fraction;
}

export function shortAddress(address: string): string {
  if (!address || address.length < 10) return address;
  return `${address.slice(0, 6)}...${address.slice(-4)}`;
}

/** A URL that is safe to put in an <img src>: an inline image, an http(s) URL, or an ipfs:// URI through a gateway. */
export function imageSrc(uri: string | undefined | null): string | null {
  if (!uri) return null;
  if (uri.startsWith('data:image/')) return uri;
  if (uri.startsWith('ipfs://')) return `${IPFS_GATEWAY}${uri.slice('ipfs://'.length)}`;
  if (/^https?:\/\//i.test(uri)) return uri;
  return null;
}
