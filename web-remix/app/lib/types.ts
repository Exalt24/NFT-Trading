/** Shapes the backend returns after `toCamelCase` in api.server.ts (the same shapes marketplace-frontend/src/types.ts uses). */

export interface NFTAttribute {
  trait_type: string;
  value: string | number;
}

export interface NFTMetadata {
  name?: string;
  description?: string;
  image?: string;
  attributes?: NFTAttribute[];
}

export interface NFT {
  tokenId: number;
  owner: string;
  metadata?: NFTMetadata | null;
  royaltyReceiver?: string | null;
  royaltyAmount?: number | null;
  mintedAt?: string | null;
}

export interface Listing {
  id: number;
  nftContract: string;
  tokenId: number;
  seller: string;
  /** Wei, as a decimal string: the backend stores prices as TEXT. */
  price: string;
  active: boolean;
  listedAt: string | null;
}

/** A listing joined to its NFT. `nft` is null when the NFT call failed, so one bad token does not blank the page. */
export interface ListingCard {
  listing: Listing;
  nft: NFT | null;
}
