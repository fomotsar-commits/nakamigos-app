import { useState, useMemo } from "react";
import NftImage from "./NftImage";
import { Eth } from "./Icons";

export default function NftCompare({ tokens, onPick }) {
  const [slot1, setSlot1] = useState(null);
  const [slot2, setSlot2] = useState(null);
  const [search1, setSearch1] = useState("");
  const [search2, setSearch2] = useState("");
  const [picking, setPicking] = useState(null); // 1 or 2

  const searchResults = useMemo(() => {
    const q = picking === 1 ? search1 : search2;
    if (!q || q.length < 1) return [];
    const lower = q.toLowerCase();
    return tokens
      .filter((t) => t.name.toLowerCase().includes(lower) || String(t.id).includes(q))
      .slice(0, 8);
  }, [tokens, search1, search2, picking]);

  const selectNft = (nft) => {
    if (picking === 1) {
      setSlot1(nft);
      setSearch1("");
    } else {
      setSlot2(nft);
      setSearch2("");
    }
    setPicking(null);
  };

  const allTraitKeys = useMemo(() => {
    const keys = new Set();
    [slot1, slot2].forEach((nft) => {
      if (nft?.attributes) {
        nft.attributes.forEach((a) => keys.add(a.key));
      }
    });
    return Array.from(keys);
  }, [slot1, slot2]);

  const getTraitValue = (nft, key) => {
    return nft?.attributes?.find((a) => a.key === key)?.value || "\u2014";
  };

  const renderSlot = (nft, slotNum) => {
    const isActive = picking === slotNum;
    const searchVal = slotNum === 1 ? search1 : search2;
    const setSearch = slotNum === 1 ? setSearch1 : setSearch2;

    if (!nft) {
      return (
        <div className="compare-slot compare-slot-empty">
          <div
            className="compare-slot-placeholder"
            onClick={() => setPicking(slotNum)}
          >
            <div style={{ fontSize: 32, opacity: 0.2, marginBottom: 8 }}>+</div>
            <div style={{ fontFamily: "var(--pixel)", fontSize: 8, color: "var(--text-dim)" }}>
              SELECT NFT {slotNum}
            </div>
          </div>
          {isActive && (
            <div className="compare-search-dropdown">
              <input
                className="compare-search-input"
                placeholder="Search by name or ID..."
                value={searchVal}
                onChange={(e) => setSearch(e.target.value)}
                autoFocus
              />
              {searchResults.map((nft) => (
                <div key={nft.id} className="compare-search-result" onClick={() => selectNft(nft)}>
                  <NftImage nft={nft} style={{ width: 32, height: 32, borderRadius: 4, objectFit: "cover", imageRendering: "pixelated" }} />
                  <span>{nft.name}</span>
                  {nft.rank && <span style={{ marginLeft: "auto", color: "var(--gold)", fontSize: 10 }}>#{nft.rank}</span>}
                </div>
              ))}
            </div>
          )}
        </div>
      );
    }

    return (
      <div className="compare-slot compare-slot-filled">
        <div className="compare-slot-image" onClick={() => onPick?.(nft)}>
          <NftImage nft={nft} large style={{ width: "100%", aspectRatio: "1", objectFit: "cover", imageRendering: "pixelated", borderRadius: 12 }} />
        </div>
        <div className="compare-slot-info">
          <div style={{ fontFamily: "var(--display)", fontSize: 16, fontWeight: 700, color: "var(--text)" }}>{nft.name}</div>
          <div style={{ display: "flex", gap: 12, marginTop: 6 }}>
            {nft.rank && (
              <span style={{ fontFamily: "var(--mono)", fontSize: 11, color: "var(--gold)" }}>Rank #{nft.rank}</span>
            )}
            {nft.price && (
              <span style={{ fontFamily: "var(--mono)", fontSize: 11, color: "var(--naka-blue)" }}>
                <Eth size={10} /> {nft.price}
              </span>
            )}
          </div>
        </div>
        <button className="compare-change-btn" onClick={() => { slotNum === 1 ? setSlot1(null) : setSlot2(null); setPicking(slotNum); }}>
          Change
        </button>
      </div>
    );
  };

  return (
    <section className="compare-section">
      <div className="compare-title">NFT COMPARE</div>
      <div className="compare-subtitle">Select two Nakamigos to compare traits, rarity, and value side by side.</div>

      <div className="compare-grid">
        {renderSlot(slot1, 1)}
        <div className="compare-vs">VS</div>
        {renderSlot(slot2, 2)}
      </div>

      {/* Trait comparison table */}
      {slot1 && slot2 && allTraitKeys.length > 0 && (
        <div className="compare-table">
          <div className="compare-table-header">
            <div className="compare-table-cell header">{slot1.name}</div>
            <div className="compare-table-cell header center">Trait</div>
            <div className="compare-table-cell header">{slot2.name}</div>
          </div>
          {/* Rarity row */}
          <div className="compare-table-row highlight">
            <div className="compare-table-cell" style={{ color: "var(--gold)" }}>
              {slot1.rank ? `#${slot1.rank}` : "\u2014"}
            </div>
            <div className="compare-table-cell center" style={{ color: "var(--text-dim)" }}>Rarity Rank</div>
            <div className="compare-table-cell" style={{ color: "var(--gold)" }}>
              {slot2.rank ? `#${slot2.rank}` : "\u2014"}
            </div>
          </div>
          {/* Price row */}
          <div className="compare-table-row">
            <div className="compare-table-cell">
              {slot1.price ? <><Eth size={10} /> {slot1.price}</> : "\u2014"}
            </div>
            <div className="compare-table-cell center" style={{ color: "var(--text-dim)" }}>Price</div>
            <div className="compare-table-cell">
              {slot2.price ? <><Eth size={10} /> {slot2.price}</> : "\u2014"}
            </div>
          </div>
          {/* Trait rows */}
          {allTraitKeys.map((key) => {
            const v1 = getTraitValue(slot1, key);
            const v2 = getTraitValue(slot2, key);
            const match = v1 === v2 && v1 !== "\u2014";
            return (
              <div key={key} className={`compare-table-row ${match ? "match" : ""}`}>
                <div className="compare-table-cell">{v1}</div>
                <div className="compare-table-cell center" style={{ color: "var(--text-dim)" }}>{key}</div>
                <div className="compare-table-cell">{v2}</div>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
