import { memo } from "react";
import { Eth } from "./Icons";
import NftImage from "./NftImage";
import { OPENSEA_ITEM } from "../constants";

export default memo(function Card({ nft, idx, onPick, view, isFavorite, onToggleFavorite }) {
  const isGallery = view === "gallery";

  const handleBuy = (e) => {
    e.stopPropagation();
    window.open(OPENSEA_ITEM(nft.id), "_blank", "noopener,noreferrer");
  };

  const handleFav = (e) => {
    e.stopPropagation();
    onToggleFavorite?.(nft.id);
  };

  return (
    <div
      className="card-reveal"
      style={{ animationDelay: `${Math.min(idx * 35, 350)}ms` }}
      onClick={() => onPick(nft)}
    >
      <div className={`nft-card ${view}`}>
        <div className="card-image-wrap">
          <NftImage nft={nft} style={{ width: "100%", height: "100%", objectFit: "cover" }} />
          <div className="card-overlay" />

          {/* Rank badge */}
          {nft.rank && (
            <div className="card-rank-badge">#{nft.rank}</div>
          )}

          {/* Favorite button */}
          {onToggleFavorite && (
            <button className={`card-fav-btn ${isFavorite ? "active" : ""}`} onClick={handleFav}>
              {isFavorite ? "\u2665" : "\u2661"}
            </button>
          )}

          <div className="card-buy-wrap">
            <button className="btn-buy-quick" onClick={handleBuy}>
              VIEW ON OPENSEA
            </button>
          </div>
        </div>
        <div className="card-footer">
          <div className="card-info">
            <div style={{ minWidth: 0, flex: 1 }}>
              <div className="card-name" style={{ fontSize: isGallery ? 14 : 12 }}>{nft.name}</div>
              <div className="card-trait">
                {nft.attributes?.[0]
                  ? `${nft.attributes[0].key}: ${nft.attributes[0].value}`
                  : `Token #${nft.id}`
                }
              </div>
            </div>
            <div style={{ textAlign: "right", flexShrink: 0 }}>
              {nft.price ? (
                <>
                  <div className="card-price" style={{ fontSize: isGallery ? 14 : 12 }}>
                    <Eth />{nft.price}
                  </div>
                  {nft.lastSale && (
                    <div className="card-last">Last: {nft.lastSale}</div>
                  )}
                </>
              ) : (
                <div className="card-id">#{nft.id}</div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}, (prev, next) => {
  return prev.nft.id === next.nft.id
    && prev.view === next.view
    && prev.isFavorite === next.isFavorite
    && prev.nft.price === next.nft.price
    && prev.nft.rank === next.nft.rank;
})
