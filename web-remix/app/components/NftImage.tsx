import { imageSrc } from '~/lib/format';

interface NftImageProps {
  uri?: string | null | undefined;
  tokenId: number;
  className?: string;
}

/** The NFT image, or a plain placeholder when the metadata has none or points somewhere this client will not load. */
export function NftImage({ uri, tokenId, className = '' }: NftImageProps) {
  const src = imageSrc(uri);
  if (!src) {
    return (
      <div className={`flex items-center justify-center bg-slate-800 text-sm text-slate-400 ${className}`}>
        NFT #{tokenId}
      </div>
    );
  }
  return <img src={src} alt={`NFT #${tokenId}`} className={`object-cover ${className}`} loading="lazy" />;
}
