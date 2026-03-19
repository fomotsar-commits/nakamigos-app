import { useMemo } from "react";
import NftImage from "./NftImage";

export default function NftMarquee({ tokens, onPick }) {
  const { row1, row2 } = useMemo(() => {
    const withImages = tokens.filter((t) => t.image);
    return {
      row1: withImages.slice(0, 20),
      row2: withImages.slice(20, 40),
    };
  }, [tokens]);

  if (row1.length < 4) return null;

  const renderTrack = (items) =>
    items.map((nft) => (
      <div key={nft.id} className="marquee-item" onClick={() => onPick?.(nft)}>
        <NftImage nft={nft} style={{ width: 36, height: 36, borderRadius: 4, objectFit: "cover", imageRendering: "pixelated" }} />
        <div>
          <div className="marquee-item-name">{nft.name}</div>
          {nft.rank && <div className="marquee-item-rank">#{nft.rank}</div>}
        </div>
      </div>
    ));

  return (
    <div className="nft-marquee">
      <div className="marquee-row">
        <div className="marquee-track">
          {renderTrack(row1)}
          {renderTrack(row1)}
        </div>
      </div>
      {row2.length >= 4 && (
        <div className="marquee-row">
          <div className="marquee-track">
            {renderTrack(row2)}
            {renderTrack(row2)}
          </div>
        </div>
      )}
    </div>
  );
}
