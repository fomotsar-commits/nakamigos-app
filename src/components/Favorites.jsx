import { useMemo } from "react";
import Card from "./Card";
import { Eth } from "./Icons";

export default function Favorites({ tokens, favorites, onPick, onToggleFavorite }) {
  const favoriteNfts = useMemo(() => {
    if (!favorites || favorites.length === 0) return [];
    return tokens.filter((t) => favorites.includes(t.id));
  }, [tokens, favorites]);

  const totalValue = useMemo(() => {
    return favoriteNfts.reduce((sum, nft) => sum + (nft.price || 0), 0);
  }, [favoriteNfts]);

  if (favorites.length === 0) {
    return (
      <section className="favorites-section">
        <div className="favorites-empty">
          <div className="favorites-empty-icon">{"\u2661"}</div>
          <h2>No Favorites Yet</h2>
          <p>Heart any NFT from the gallery to add it to your favorites collection.</p>
          <div className="favorites-empty-hint">
            <span className="pixel-badge">TIP</span>
            <span style={{ fontFamily: "var(--display)", fontSize: 12, color: "var(--text-dim)" }}>
              Click the {"\u2661"} icon on any card or in the detail modal
            </span>
          </div>
        </div>
      </section>
    );
  }

  return (
    <section className="favorites-section">
      <div className="favorites-header">
        <div>
          <div className="favorites-title">MY FAVORITES</div>
          <div className="favorites-subtitle">
            Your curated collection of {favoriteNfts.length} Nakamigos
          </div>
        </div>
        <div className="favorites-stats">
          <div className="favorites-stat">
            <div style={{ fontFamily: "var(--mono)", fontSize: 9, color: "var(--text-dim)", letterSpacing: "0.06em" }}>SAVED</div>
            <div style={{ fontFamily: "var(--display)", fontSize: 22, fontWeight: 700, color: "#f87171" }}>
              {favorites.length}
            </div>
          </div>
          {totalValue > 0 && (
            <div className="favorites-stat">
              <div style={{ fontFamily: "var(--mono)", fontSize: 9, color: "var(--text-dim)", letterSpacing: "0.06em" }}>EST. VALUE</div>
              <div style={{ fontFamily: "var(--display)", fontSize: 22, fontWeight: 700, color: "var(--gold)" }}>
                <Eth size={14} /> {totalValue.toFixed(2)}
              </div>
            </div>
          )}
        </div>
      </div>

      <div className="gallery-grid gallery">
        {favoriteNfts.map((nft, i) => (
          <Card
            key={nft.id}
            nft={nft}
            idx={i}
            onPick={onPick}
            view="gallery"
            isFavorite={true}
            onToggleFavorite={onToggleFavorite}
          />
        ))}
      </div>

      {favoriteNfts.length < favorites.length && (
        <div style={{ textAlign: "center", padding: 24, fontFamily: "var(--mono)", fontSize: 11, color: "var(--text-dim)" }}>
          {favorites.length - favoriteNfts.length} favorited NFTs not yet loaded. Scroll the gallery to load more.
        </div>
      )}
    </section>
  );
}
