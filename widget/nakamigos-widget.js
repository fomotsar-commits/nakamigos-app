/**
 * Nakamigos Marketplace Widget — Web Component
 * Embeddable NFT listing viewer + buy button.
 * Pattern from Reservoir's embed and Shopify's buy button.
 *
 * Usage:
 *   <nakamigos-marketplace collection="nakamigos" theme="dark" max-items="12" />
 *
 * All trades route through the native orderbook (0.5% fee).
 */

const API_BASE = "https://nakamigos.gallery/api/v1";

/** Escape HTML special characters to prevent XSS in innerHTML contexts. */
function escapeHtml(str) {
  const div = document.createElement("div");
  div.appendChild(document.createTextNode(String(str)));
  return div.innerHTML;
}

const STYLES = `
  :host {
    display: block;
    font-family: 'SF Mono', 'Fira Code', 'Courier New', monospace;
    --bg: #09090b;
    --surface: #111113;
    --border: rgba(111,168,220,0.12);
    --text: #e8e8ec;
    --text-dim: #888;
    --gold: #c8a850;
    --blue: #6fa8dc;
    --green: #4caf50;
  }
  :host([theme="light"]) {
    --bg: #fafafa;
    --surface: #ffffff;
    --border: rgba(0,0,0,0.1);
    --text: #1a1a1a;
    --text-dim: #666;
  }
  .naka-widget {
    background: var(--bg);
    border: 1px solid var(--border);
    border-radius: 12px;
    padding: 16px;
    color: var(--text);
  }
  .naka-header {
    display: flex;
    justify-content: space-between;
    align-items: center;
    margin-bottom: 12px;
  }
  .naka-title {
    font-size: 11px;
    letter-spacing: 0.1em;
    color: var(--gold);
    text-transform: uppercase;
  }
  .naka-subtitle {
    font-size: 10px;
    color: var(--text-dim);
    margin-top: 2px;
  }
  .naka-grid {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(140px, 1fr));
    gap: 8px;
  }
  .naka-item {
    background: var(--surface);
    border: 1px solid var(--border);
    border-radius: 8px;
    overflow: hidden;
    cursor: pointer;
    transition: border-color 0.15s;
  }
  .naka-item:hover {
    border-color: var(--blue);
  }
  .naka-img {
    width: 100%;
    aspect-ratio: 1;
    object-fit: cover;
    background: var(--surface);
    image-rendering: pixelated;
  }
  .naka-info {
    padding: 8px;
  }
  .naka-name {
    font-size: 11px;
    color: var(--text);
    margin-bottom: 4px;
  }
  .naka-price {
    font-size: 12px;
    color: var(--gold);
    font-weight: 600;
  }
  .naka-buy {
    width: 100%;
    margin-top: 6px;
    padding: 6px 0;
    border: 1px solid var(--gold);
    background: rgba(200,168,80,0.1);
    color: var(--gold);
    border-radius: 6px;
    font-size: 10px;
    cursor: pointer;
    font-family: inherit;
    letter-spacing: 0.08em;
    text-transform: uppercase;
  }
  .naka-buy:hover,
  .naka-buy:focus-visible {
    background: rgba(200,168,80,0.2);
    outline: 1px solid var(--gold);
    outline-offset: 1px;
  }
  .naka-img-fallback {
    width: 100%;
    aspect-ratio: 1;
    background: var(--surface);
    display: flex;
    align-items: center;
    justify-content: center;
    color: var(--text-dim);
    font-size: 10px;
  }
  .naka-loading {
    text-align: center;
    padding: 20px;
    color: var(--text-dim);
    font-size: 11px;
  }
  .naka-footer {
    margin-top: 12px;
    text-align: center;
  }
  .naka-footer a {
    font-size: 9px;
    color: var(--text-dim);
    text-decoration: none;
    letter-spacing: 0.08em;
  }
  .naka-footer a:hover {
    color: var(--gold);
  }
`;

class NakamigosMarketplace extends HTMLElement {
  constructor() {
    super();
    this.attachShadow({ mode: "open" });
  }

  connectedCallback() {
    const collection = this.getAttribute("collection") || "nakamigos";
    const maxItems = parseInt(this.getAttribute("max-items") || "12");
    const showBuy = this.getAttribute("show-buy") !== "false";

    const safeCollection = escapeHtml(collection);
    const safeSlug = encodeURIComponent(collection);

    this.shadowRoot.innerHTML = `
      <style>${STYLES}</style>
      <div class="naka-widget">
        <div class="naka-header">
          <div>
            <div class="naka-title">${safeCollection.toUpperCase()}</div>
            <div class="naka-subtitle">Floor listings</div>
          </div>
        </div>
        <div class="naka-loading">Loading listings...</div>
        <div class="naka-grid" style="display:none"></div>
        <div class="naka-footer">
          <a href="https://nakamigos.gallery/${safeSlug}/listings" target="_blank" rel="noopener">
            View all on Nakamigos Gallery
          </a>
        </div>
      </div>
    `;

    this.fetchListings(collection, maxItems, showBuy);
  }

  async fetchListings(collection, maxItems, showBuy) {
    try {
      const res = await fetch(`${API_BASE}?route=listings&slug=${encodeURIComponent(collection)}&limit=${maxItems}`);
      if (!res.ok) throw new Error(`API ${res.status}`);
      const data = await res.json();

      const grid = this.shadowRoot.querySelector(".naka-grid");
      const loading = this.shadowRoot.querySelector(".naka-loading");

      if (!data.listings || data.listings.length === 0) {
        loading.textContent = "No listings available";
        return;
      }

      loading.style.display = "none";
      grid.style.display = "grid";

      // Fetch token metadata for images
      // The API resolves contract from slug, so we pass slug instead of
      // the previously broken `contract=${l.maker ? "" : ""}` ternary.
      const safeSlug = encodeURIComponent(collection);
      const tokenRes = await Promise.all(
        data.listings.slice(0, maxItems).map(l =>
          fetch(`${API_BASE}?route=token&slug=${safeSlug}&tokenId=${encodeURIComponent(l.tokenId)}`)
            .then(r => r.ok ? r.json() : null)
            .catch(() => null)
        )
      );

      data.listings.slice(0, maxItems).forEach((listing, i) => {
        const meta = tokenRes[i];
        const item = document.createElement("div");
        item.className = "naka-item";

        // Build card safely — escape all API-sourced values
        const safeTokenId = escapeHtml(listing.tokenId);
        const safePrice = escapeHtml(listing.price);
        const safeHash = escapeHtml(listing.orderHash || "");

        // For image src, validate it looks like a URL (https only)
        let imgHtml = `<div class="naka-img"></div>`;
        if (meta?.image && /^https:\/\//.test(meta.image)) {
          imgHtml = `<img class="naka-img" src="${escapeHtml(meta.image)}" alt="NFT #${safeTokenId}" loading="lazy" />`;
        }

        item.innerHTML = `
          ${imgHtml}
          <div class="naka-info">
            <div class="naka-name">#${safeTokenId}</div>
            <div class="naka-price">${safePrice} ETH</div>
            ${showBuy ? `<button class="naka-buy" data-token="${safeTokenId}" data-hash="${safeHash}">Buy Now</button>` : ""}
          </div>
        `;
        // Add image error fallback via event listener (no inline handlers)
        const img = item.querySelector("img.naka-img");
        if (img) {
          img.addEventListener("error", () => {
            const fallback = document.createElement("div");
            fallback.className = "naka-img-fallback";
            fallback.textContent = `#${listing.tokenId}`;
            img.replaceWith(fallback);
          }, { once: true });
        }

        // Add aria-label for accessibility
        const btn = item.querySelector(".naka-buy");
        if (btn) btn.setAttribute("aria-label", `Buy NFT #${listing.tokenId}`);

        grid.appendChild(item);
      });

      // Buy button clicks — navigate to listing page
      if (showBuy) {
        grid.addEventListener("click", (e) => {
          const btn = e.target.closest(".naka-buy");
          if (!btn) return;
          const tokenId = encodeURIComponent(btn.dataset.token);
          window.open(`https://nakamigos.gallery/${safeSlug}/nft/${tokenId}`, "_blank", "noopener");
        });
      }
    } catch (err) {
      const loading = this.shadowRoot.querySelector(".naka-loading");
      loading.textContent = "Failed to load listings";
    }
  }
}

customElements.define("nakamigos-marketplace", NakamigosMarketplace);
