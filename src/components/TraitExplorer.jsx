import { useState, useMemo } from "react";
import NftImage from "./NftImage";
import TraitBidPanel from "./TraitBidPanel";
import MakeOfferModal from "./MakeOfferModal";

export default function TraitExplorer({ tokens, onPick, wallet, onConnect, addToast }) {
  const [selected, setSelected] = useState(null);
  const [offerTrait, setOfferTrait] = useState(null);

  const traitMap = useMemo(() => {
    const map = {};
    for (const token of tokens) {
      for (const attr of token.attributes || []) {
        if (!map[attr.key]) map[attr.key] = {};
        map[attr.key][attr.value] = (map[attr.key][attr.value] || 0) + 1;
      }
    }
    return Object.entries(map)
      .map(([key, values]) => ({
        key,
        values: Object.entries(values)
          .map(([value, count]) => ({ value, count }))
          .sort((a, b) => a.count - b.count),
        totalValues: Object.keys(values).length,
      }))
      .sort((a, b) => a.totalValues - b.totalValues);
  }, [tokens]);

  const matchingNfts = useMemo(() => {
    if (!selected) return [];
    return tokens.filter((t) =>
      t.attributes?.some((a) => a.key === selected.key && a.value === selected.value)
    );
  }, [tokens, selected]);

  if (selected) {
    return (
      <section className="trait-explorer">
        <button className="trait-back-btn" onClick={() => setSelected(null)}>
          {"\u2190"} Back to Traits
        </button>
        <div className="trait-selected-header">
          <span className="trait-selected-badge">{selected.key}</span>
          <span style={{ fontFamily: "var(--display)", fontSize: 18, fontWeight: 600, color: "var(--text)" }}>
            {selected.value}
          </span>
          <span style={{ fontFamily: "var(--mono)", fontSize: 12, color: "var(--text-dim)" }}>
            {matchingNfts.length} NFTs
          </span>
        </div>
        <TraitBidPanel
          traitKey={selected.key}
          traitValue={selected.value}
          matchCount={matchingNfts.length}
          wallet={wallet}
          onConnect={onConnect}
          addToast={addToast}
          onMakeOffer={(trait) => setOfferTrait(trait)}
        />
        <div className="trait-nft-grid">
          {matchingNfts.slice(0, 60).map((nft) => (
            <div key={nft.id} className="trait-nft-item" onClick={() => onPick(nft)}>
              <NftImage nft={nft} style={{ width: "100%", aspectRatio: "1", objectFit: "cover", imageRendering: "pixelated" }} />
              <div className="trait-nft-info">
                <div className="trait-nft-name">{nft.name}</div>
              </div>
            </div>
          ))}
        </div>

        {offerTrait && (
          <MakeOfferModal
            trait={offerTrait}
            onClose={() => setOfferTrait(null)}
            wallet={wallet}
            onConnect={onConnect}
            addToast={addToast}
          />
        )}
      </section>
    );
  }

  return (
    <section className="trait-explorer">
      <div className="trait-explorer-title">TRAIT EXPLORER</div>
      <div className="trait-explorer-subtitle">
        Click any trait value to see all NFTs with that trait. Rarest traits listed first.
      </div>
      <div className="trait-categories-grid">
        {traitMap.map((category) => (
          <div key={category.key} className="trait-category-card">
            <div className="trait-category-name">{category.key}</div>
            <div className="trait-category-count">{category.totalValues} values</div>
            {category.values.slice(0, 8).map((v) => (
              <div
                key={v.value}
                className="trait-value-item"
                onClick={() => setSelected({ key: category.key, value: v.value })}
              >
                <span className="trait-value-name">{v.value}</span>
                <span className="trait-value-count">{v.count}</span>
              </div>
            ))}
            {category.values.length > 8 && (
              <div style={{ fontFamily: "var(--mono)", fontSize: 10, color: "var(--text-muted)", padding: "6px 10px" }}>
                +{category.values.length - 8} more
              </div>
            )}
          </div>
        ))}
      </div>

      {offerTrait && (
        <MakeOfferModal
          trait={offerTrait}
          onClose={() => setOfferTrait(null)}
          wallet={wallet}
          onConnect={onConnect}
          addToast={addToast}
        />
      )}
    </section>
  );
}
