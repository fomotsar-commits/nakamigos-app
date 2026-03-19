import { useState, useEffect } from "react";

export default function NftImage({ nft, style, className, large }) {
  const [failed, setFailed] = useState(false);

  // Use the image URL from API data (Alchemy provides reliable CDN URLs)
  const src = large
    ? (nft.imageLarge || nft.image)
    : nft.image;

  useEffect(() => {
    setFailed(false);
  }, [nft.id, src]);

  if (failed || !src) {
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
      onError={() => setFailed(true)}
      className={className || ""}
      style={{ ...style, imageRendering: "pixelated" }}
    />
  );
}
