# Nakamigos — The Gallery

A premium community marketplace for Nakamigos holders on Ethereum Mainnet.

**Contract:** `0xd774557b647330c91bf44cfeab205095f7e6c367`

## Quick Start

```bash
# Install dependencies
npm install

# Run locally
npm run dev
```

Opens at `http://localhost:3000`

## Build & Deploy

```bash
# Build for production
npm run build

# Preview production build
npm run preview
```

The `dist/` folder is ready to deploy to:

- **Vercel** — `npx vercel` (zero config)
- **Netlify** — drag `dist/` folder to netlify.com/drop
- **Cloudflare Pages** — connect repo or upload `dist/`
- **GitHub Pages** — push `dist/` to `gh-pages` branch
- **IPFS** — `npx ipfs-deploy dist/` for decentralized hosting

## Features

- Real Nakamigos NFT images via Reservoir/Alchemy CDN
- Gallery + Compact view modes
- Hero showcase with auto-rotating featured NFTs
- Whale tracker with ENS resolution
- Live activity feed ticker
- Immersive detail modal with Buy/Bid
- Links to OpenSea, Blur, Etherscan per NFT
- Cinematic particle background
- Gold luxury aesthetic (Sora + Cormorant Garamond + IBM Plex Mono)

## Tech Stack

- React 18 + Vite
- Zero dependencies beyond React (no CSS frameworks, no UI libs)
- Vanilla CSS animations
- Canvas API for background effects

## Next Steps

- [ ] ethers.js + Alchemy for live onchain data
- [ ] WalletConnect / MetaMask integration
- [ ] Real-time floor price from Reservoir API
- [ ] Trait-based filtering from contract metadata
- [ ] On-chain buy/bid transactions via Seaport
- [ ] ENS avatar resolution for whale profiles

## License

MIT
