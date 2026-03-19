import { useState, useEffect, useRef, useCallback, useMemo } from "react";
import Skeleton from "./Skeleton";
import VirtualGalleryGrid from "./VirtualGalleryGrid";
import { SORT_OPTIONS } from "../constants";

// Debounce hook
function useDebounce(value, delay = 300) {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const timer = setTimeout(() => setDebounced(value), delay);
    return () => clearTimeout(timer);
  }, [value, delay]);
  return debounced;
}

export default function Gallery({ tokens, loading, error, hasMore, onLoadMore, onFilter, onPick, traitFilters, activeFilters, sortBy, onSort, favorites, onToggleFavorite, cart, onAddToCart }) {
  const [search, setSearch] = useState("");
  const [viewMode, setViewMode] = useState("gallery");
  const debouncedSearch = useDebounce(search, 250);

  // Client-side search on loaded tokens (debounced)
  const displayed = useMemo(() => {
    if (!debouncedSearch) return tokens;
    const q = debouncedSearch.toLowerCase();
    return tokens.filter((n) =>
      n.name.toLowerCase().includes(q) || String(n.id).includes(q)
    );
  }, [tokens, debouncedSearch]);

  const handleTraitFilter = (key, value) => {
    const next = { ...activeFilters };
    if (value) {
      next[key] = value;
    } else {
      delete next[key];
    }
    onFilter(next);
  };

  const clearFilters = () => {
    onFilter({});
  };

  const hasActiveFilters = Object.keys(activeFilters).length > 0;

  return (
    <section style={{ position: "relative", zIndex: 1, maxWidth: 1440, margin: "0 auto" }}>
      {/* Toolbar */}
      <div className="toolbar">
        <div className="search-wrap">
          <span className="search-icon">{"\u2315"}</span>
          <input
            className="search-input"
            placeholder="Search by name or token ID"
            aria-label="Search NFTs by name or token ID"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>

        <select
          className="sort-select"
          value={sortBy || "tokenId"}
          onChange={(e) => onSort(e.target.value)}
          aria-label="Sort NFTs"
        >
          {SORT_OPTIONS.map(opt => (
            <option key={opt.value} value={opt.value}>{opt.label}</option>
          ))}
        </select>

        <div className="view-toggle" role="group" aria-label="View mode">
          {[["gallery", "\u229E"], ["compact", "\u229F"]].map(([k, icon]) => (
            <button key={k} onClick={() => setViewMode(k)} className={`view-btn ${viewMode === k ? "active" : ""}`} aria-label={`${k} view`} aria-pressed={viewMode === k}>
              {icon}
            </button>
          ))}
        </div>

        <div className="item-count">{displayed.length} items</div>
      </div>

      {/* Trait Filters */}
      {traitFilters.length > 0 && (
        <div className="trait-filters" role="group" aria-label="Trait filters">
          {traitFilters.slice(0, 8).map((attr) => (
            <select
              key={attr.key}
              className={`trait-select ${activeFilters[attr.key] ? "active" : ""}`}
              value={activeFilters[attr.key] || ""}
              onChange={(e) => handleTraitFilter(attr.key, e.target.value)}
              aria-label={`Filter by ${attr.key}`}
            >
              <option value="">{attr.key}</option>
              {attr.values.slice(0, 50).map((v) => (
                <option key={v.value} value={v.value}>
                  {v.value} ({v.count})
                </option>
              ))}
            </select>
          ))}
          {hasActiveFilters && (
            <button className="clear-filters" onClick={clearFilters}>Clear All</button>
          )}
        </div>
      )}

      {/* Error Banner */}
      {error && (
        <div className="error-banner">
          <span>{error}</span>
          <button onClick={onLoadMore}>Retry</button>
        </div>
      )}

      {/* Virtualized Grid */}
      <VirtualGalleryGrid
        tokens={displayed}
        loading={loading}
        onPick={onPick}
        viewMode={viewMode}
        favorites={favorites}
        onToggleFavorite={onToggleFavorite}
        hasMore={hasMore && !search}
        onLoadMore={onLoadMore}
        cart={cart}
        onAddToCart={onAddToCart}
      />

      {/* Empty State */}
      {!loading && displayed.length === 0 && (
        <div className="empty-state">
          {search ? "No results found." : hasActiveFilters ? "No NFTs match these filters." : "No tokens available."}
        </div>
      )}
    </section>
  );
}
