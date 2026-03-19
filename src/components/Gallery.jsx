import { useState, useEffect, useRef, useCallback, useMemo } from "react";
import Skeleton from "./Skeleton";
import VirtualGalleryGrid from "./VirtualGalleryGrid";
import FilterSidebar, { FilterPills, MobileFilterButton } from "./FilterSidebar";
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

export default function Gallery({ tokens, loading, error, hasMore, onLoadMore, onFilter, onPick, traitFilters, activeFilters, sortBy, onSort, favorites, onToggleFavorite, cart, onAddToCart, listings, allTokens }) {
  const [search, setSearch] = useState("");
  const [viewMode, setViewMode] = useState("gallery");
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);
  const [listedOnly, setListedOnly] = useState(false);
  const [priceRange, setPriceRange] = useState({ min: "", max: "" });
  const debouncedSearch = useDebounce(search, 250);

  // Client-side search + listed-only + price range filtering on loaded tokens (debounced)
  const displayed = useMemo(() => {
    let result = tokens;

    if (debouncedSearch) {
      const q = debouncedSearch.toLowerCase();
      result = result.filter((n) =>
        n.name.toLowerCase().includes(q) || String(n.id).includes(q)
      );
    }

    if (listedOnly && listings) {
      const listedIds = new Set(listings.map((l) => String(l.tokenId || l.id)));
      result = result.filter((n) => listedIds.has(String(n.id)));
    }

    if (priceRange.min || priceRange.max) {
      const min = priceRange.min ? parseFloat(priceRange.min) : 0;
      const max = priceRange.max ? parseFloat(priceRange.max) : Infinity;
      result = result.filter((n) => {
        const p = n.price || 0;
        return p >= min && p <= max;
      });
    }

    return result;
  }, [tokens, debouncedSearch, listedOnly, listings, priceRange]);

  const hasActiveFilters = Object.keys(activeFilters).length > 0 || listedOnly || priceRange.min || priceRange.max;

  const totalTokens = allTokens?.length || tokens.length;

  return (
    <section style={{ position: "relative", zIndex: 1, maxWidth: 1440, margin: "0 auto" }}>
      {/* Toolbar */}
      <div className="toolbar">
        <MobileFilterButton
          activeCount={Object.values(activeFilters).reduce((c, v) => c + v.length, 0) + (listedOnly ? 1 : 0)}
          onClick={() => setMobileSidebarOpen(true)}
        />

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

      {/* Main layout: sidebar + content */}
      <div style={{
        display: "grid",
        gridTemplateColumns: sidebarOpen ? "260px 1fr" : "1fr",
        gap: 0,
        minHeight: 400,
      }} className="gallery-layout">
        {/* FilterSidebar */}
        {sidebarOpen && (
          <FilterSidebar
            traitFilters={traitFilters}
            activeFilters={activeFilters}
            onFilterChange={onFilter}
            listings={listings}
            totalTokens={totalTokens}
            onClose={() => setMobileSidebarOpen(false)}
            isOpen={mobileSidebarOpen || sidebarOpen}
            listedOnly={listedOnly}
            onToggleListedOnly={() => setListedOnly((v) => !v)}
            priceRange={priceRange}
            onPriceChange={setPriceRange}
          />
        )}

        {/* Mobile sidebar overlay */}
        {!sidebarOpen && mobileSidebarOpen && (
          <FilterSidebar
            traitFilters={traitFilters}
            activeFilters={activeFilters}
            onFilterChange={onFilter}
            listings={listings}
            totalTokens={totalTokens}
            onClose={() => setMobileSidebarOpen(false)}
            isOpen={mobileSidebarOpen}
            listedOnly={listedOnly}
            onToggleListedOnly={() => setListedOnly((v) => !v)}
            priceRange={priceRange}
            onPriceChange={setPriceRange}
          />
        )}

        {/* Content area */}
        <div style={{ minWidth: 0 }}>
          {/* Filter pills */}
          <FilterPills
            activeFilters={activeFilters}
            onFilterChange={onFilter}
            listedOnly={listedOnly}
            onToggleListedOnly={() => setListedOnly(false)}
            priceRange={priceRange}
            onClearPrice={() => setPriceRange({ min: "", max: "" })}
          />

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
        </div>
      </div>

      {/* Responsive CSS for mobile filter button and sidebar grid */}
      <style>{`
        .mobile-filter-btn { display: none !important; }
        @media (max-width: 767px) {
          .mobile-filter-btn { display: inline-flex !important; }
          .gallery-layout { grid-template-columns: 1fr !important; }
          .gallery-layout > div:first-child[style*="width: 260"] { display: none; }
        }
      `}</style>
    </section>
  );
}
