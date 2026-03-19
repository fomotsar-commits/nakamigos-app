import { useState, useCallback, useEffect } from "react";
import NftImage from "./NftImage";
import { Eth } from "./Icons";

function loadWatchlist() {
  try { return JSON.parse(localStorage.getItem("nakamigos_watchlist") || "[]"); } catch { return []; }
}
function saveWatchlist(items) {
  localStorage.setItem("nakamigos_watchlist", JSON.stringify(items));
}

export default function Watchlist({ tokens, onPick, addToast }) {
  const [watchlist, setWatchlist] = useState(loadWatchlist);
  const [search, setSearch] = useState("");
  const [showSearch, setShowSearch] = useState(false);

  const searchResults = search.length > 0
    ? tokens.filter((t) => t.name.toLowerCase().includes(search.toLowerCase()) || String(t.id).includes(search)).slice(0, 6)
    : [];

  const addToWatchlist = useCallback((nft) => {
    setWatchlist((prev) => {
      if (prev.some((w) => w.id === nft.id)) return prev;
      const next = [...prev, { id: nft.id, addedAt: Date.now(), targetPrice: null, note: "" }];
      saveWatchlist(next);
      addToast?.(`Added ${nft.name} to watchlist`, "success");
      return next;
    });
    setSearch("");
    setShowSearch(false);
  }, [addToast]);

  const removeFromWatchlist = useCallback((id) => {
    setWatchlist((prev) => {
      const next = prev.filter((w) => w.id !== id);
      saveWatchlist(next);
      return next;
    });
  }, []);

  const updateNote = useCallback((id, note) => {
    setWatchlist((prev) => {
      const next = prev.map((w) => w.id === id ? { ...w, note } : w);
      saveWatchlist(next);
      return next;
    });
  }, []);

  const updateTarget = useCallback((id, targetPrice) => {
    setWatchlist((prev) => {
      const next = prev.map((w) => w.id === id ? { ...w, targetPrice: targetPrice || null } : w);
      saveWatchlist(next);
      return next;
    });
  }, []);

  const watchedNfts = tokens.filter((t) => watchlist.some((w) => w.id === t.id));
  const getWatchData = (id) => watchlist.find((w) => w.id === id) || {};

  return (
    <section className="watchlist-section">
      <div className="watchlist-header">
        <div>
          <div className="watchlist-title">WATCHLIST</div>
          <div className="watchlist-subtitle">Track specific NFTs and set price alerts</div>
        </div>
        <button className="watchlist-add-btn" onClick={() => setShowSearch(!showSearch)}>
          + Add to Watchlist
        </button>
      </div>

      {/* Search to add */}
      {showSearch && (
        <div className="watchlist-search-wrap">
          <input
            className="watchlist-search-input"
            placeholder="Search by name or token ID..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            autoFocus
          />
          {searchResults.length > 0 && (
            <div className="watchlist-search-results">
              {searchResults.map((nft) => (
                <div key={nft.id} className="watchlist-search-item" onClick={() => addToWatchlist(nft)}>
                  <NftImage nft={nft} style={{ width: 32, height: 32, borderRadius: 4, objectFit: "cover", imageRendering: "pixelated" }} />
                  <span style={{ fontFamily: "var(--display)", fontSize: 12, color: "var(--text)" }}>{nft.name}</span>
                  {nft.rank && <span style={{ fontFamily: "var(--mono)", fontSize: 10, color: "var(--gold)", marginLeft: "auto" }}>#{nft.rank}</span>}
                  <span style={{ fontFamily: "var(--mono)", fontSize: 10, color: "var(--text-muted)", marginLeft: 8 }}>+ Add</span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Empty state */}
      {watchlist.length === 0 && (
        <div className="watchlist-empty">
          <div style={{ fontSize: 40, opacity: 0.15, marginBottom: 12 }}>{"\u{1F50D}"}</div>
          <h3 style={{ fontFamily: "var(--display)", fontSize: 18, fontWeight: 600, color: "var(--text)", marginBottom: 6 }}>
            Your Watchlist is Empty
          </h3>
          <p style={{ fontFamily: "var(--display)", fontSize: 13, color: "var(--text-dim)" }}>
            Add NFTs to track their prices and set alerts.
          </p>
        </div>
      )}

      {/* Watchlist items */}
      <div className="watchlist-grid">
        {watchedNfts.map((nft) => {
          const data = getWatchData(nft.id);
          const belowTarget = data.targetPrice && nft.price && nft.price <= data.targetPrice;
          return (
            <div key={nft.id} className={`watchlist-card ${belowTarget ? "alert" : ""}`}>
              <div className="watchlist-card-image" onClick={() => onPick(nft)}>
                <NftImage nft={nft} style={{ width: "100%", height: "100%", objectFit: "cover", imageRendering: "pixelated" }} />
              </div>
              <div className="watchlist-card-body">
                <div className="watchlist-card-top">
                  <span style={{ fontFamily: "var(--display)", fontSize: 13, fontWeight: 600, color: "var(--text)" }}>{nft.name}</span>
                  <button className="watchlist-remove" onClick={() => removeFromWatchlist(nft.id)} title="Remove">{"\u2715"}</button>
                </div>
                <div className="watchlist-card-meta">
                  {nft.rank && <span style={{ color: "var(--gold)" }}>Rank #{nft.rank}</span>}
                  {nft.price && <span style={{ color: "var(--naka-blue)" }}><Eth size={10} /> {nft.price}</span>}
                </div>
                <div className="watchlist-card-inputs">
                  <div>
                    <label style={{ fontFamily: "var(--mono)", fontSize: 8, color: "var(--text-dim)", letterSpacing: "0.06em" }}>TARGET PRICE (ETH)</label>
                    <input
                      type="number"
                      step="0.001"
                      className="watchlist-target-input"
                      placeholder="0.00"
                      value={data.targetPrice || ""}
                      onChange={(e) => updateTarget(nft.id, parseFloat(e.target.value))}
                    />
                  </div>
                  <div>
                    <label style={{ fontFamily: "var(--mono)", fontSize: 8, color: "var(--text-dim)", letterSpacing: "0.06em" }}>NOTE</label>
                    <input
                      className="watchlist-note-input"
                      placeholder="Add a note..."
                      value={data.note || ""}
                      onChange={(e) => updateNote(nft.id, e.target.value)}
                    />
                  </div>
                </div>
                {belowTarget && (
                  <div className="watchlist-alert-badge">
                    {"\u26A0"} Below target price!
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
