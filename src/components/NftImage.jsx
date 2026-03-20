import { useState, useEffect, memo } from "react";
import { CONTRACT } from "../constants";

// Alchemy NFT image CDN — direct URL, no API call needed
const ALCHEMY_KEY = import.meta.env.VITE_ALCHEMY_API_KEY || "demo";
const alchemyCdnUrl = (tokenId) =>
  `https://nft-cdn.alchemy.com/eth-mainnet/${CONTRACT}/${tokenId}`;

// Alchemy metadata API fallback — fetch image URL from metadata
const alchemyMetadata = (tokenId) =>
  `https://eth-mainnet.g.alchemy.com/nft/v3/${ALCHEMY_KEY}/getNFTMetadata?contractAddress=${CONTRACT}&tokenId=${tokenId}&refreshCache=false`;

// Cache: maps tokenId -> resolved image URL (survives across renders)
const resolvedUrls = new Map();

export default memo(function NftImage({ nft, style, className, large }) {
  const [failCount, setFailCount] = useState(0);
  const [dynamicSrc, setDynamicSrc] = useState(() => resolvedUrls.get(nft.id) || null);

  const primarySrc = large
    ? (nft.imageLarge || nft.image)
    : nft.image;

  const src = dynamicSrc || primarySrc;

  useEffect(() => {
    setFailCount(0);
    setDynamicSrc(resolvedUrls.get(nft.id) || null);
  }, [nft.id, primarySrc]);

  const handleError = async () => {
    if (failCount === 0 && nft.id) {
      // First failure: try Alchemy CDN direct URL
      setFailCount(1);
      const cdnUrl = alchemyCdnUrl(nft.id);
      setDynamicSrc(cdnUrl);
      resolvedUrls.set(nft.id, cdnUrl);
      return;
    }

    if (failCount === 1 && nft.id) {
      // Second failure: try fetching URL from Alchemy metadata API
      setFailCount(2);
      try {
        const res = await fetch(alchemyMetadata(nft.id));
        if (res.ok) {
          const data = await res.json();
          const url = data.image?.cachedUrl || data.image?.pngUrl || data.image?.originalUrl;
          if (url) {
            setDynamicSrc(url);
            resolvedUrls.set(nft.id, url);
            return;
          }
        }
      } catch { /* fall through to placeholder */ }
      setFailCount(3);
      return;
    }

    // All fallbacks exhausted
    setFailCount(3);
  };

  if (failCount >= 3 || !src) {
    return (
      <div className="nft-placeholder" style={style}>
        <div style={{ textAlign: "center" }}>
          <div className="nft-placeholder-icon">N</div>
          <div className="nft-placeholder-id">#{nft.id}</div>
        </div>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={nft.name}
      loading="lazy"
      onError={handleError}
      className={className || ""}
      style={{ ...style, imageRendering: "pixelated", aspectRatio: "1" }}
    />
  );
});
