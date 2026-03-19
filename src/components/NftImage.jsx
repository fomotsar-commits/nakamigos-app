import { useState, useEffect, memo } from "react";
import { CONTRACT } from "../constants";

// Alchemy NFT CDN fallback — works for any token if we know the contract
const ALCHEMY_KEY = import.meta.env.VITE_ALCHEMY_API_KEY || "demo";
const alchemyFallback = (tokenId) =>
  `https://eth-mainnet.g.alchemy.com/nft/v3/${ALCHEMY_KEY}/getNFTMetadata?contractAddress=${CONTRACT}&tokenId=${tokenId}&refreshCache=false`;

// Cache failed image URLs with TTL to avoid repeated network requests
// Entries expire after 5 minutes so CDN recovery is picked up
const failedUrls = new Map();
const FAIL_TTL = 5 * 60 * 1000;
const MAX_FAIL_CACHE = 500;

function isUrlFailed(url) {
  if (!failedUrls.has(url)) return false;
  if (Date.now() - failedUrls.get(url) > FAIL_TTL) {
    failedUrls.delete(url);
    return false;
  }
  return true;
}

function markUrlFailed(url) {
  if (failedUrls.size >= MAX_FAIL_CACHE) {
    // Evict oldest entry
    const oldest = failedUrls.keys().next().value;
    failedUrls.delete(oldest);
  }
  failedUrls.set(url, Date.now());
}

export default memo(function NftImage({ nft, style, className, large }) {
  const [failCount, setFailCount] = useState(0);
  const [dynamicSrc, setDynamicSrc] = useState(null);

  const primarySrc = large
    ? (nft.imageLarge || nft.image)
    : nft.image;

  const src = dynamicSrc || primarySrc;

  useEffect(() => {
    setFailCount(0);
    setDynamicSrc(null);
  }, [nft.id, primarySrc]);

  const handleError = async () => {
    if (failCount === 0 && nft.id && !isUrlFailed(primarySrc)) {
      // First failure: try fetching image URL from Alchemy directly
      setFailCount(1);
      markUrlFailed(primarySrc);
      try {
        const res = await fetch(alchemyFallback(nft.id));
        if (res.ok) {
          const data = await res.json();
          const url = data.image?.cachedUrl || data.image?.pngUrl || data.image?.originalUrl;
          if (url) {
            setDynamicSrc(url);
            return;
          }
        }
      } catch { /* fall through to placeholder */ }
      setFailCount(2);
    } else {
      setFailCount(2);
    }
  };

  if (failCount >= 2 || !src) {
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
