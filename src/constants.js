export const CONTRACT = "0xd774557b647330c91bf44cfeab205095f7e6c367";
export const COLLECTION_SLUG = "nakamigos";

// IPFS metadata base for Nakamigos
export const METADATA_BASE = "https://alchemy.mypinata.cloud/ipfs/QmaN1jRPtmzeqhp6s3mR1SRK4q1xWPvFvwqW1jyN6trir9";

export const SORT_OPTIONS = [
  { value: "tokenId", label: "Token ID: Low \u2192 High" },
  { value: "tokenId-desc", label: "Token ID: High \u2192 Low" },
  { value: "rarity", label: "Rarity: Rarest First" },
  { value: "price", label: "Price: High \u2192 Low" },
  { value: "price-asc", label: "Price: Low \u2192 High" },
];

// Seaport / WETH addresses
export const WETH = "0xC02aaA39b223FE8D0A0e5C4F27eAD9083C756Cc2";
export const SEAPORT_ADDRESS = "0x00000000000000ADc04C56Bf30aC9d3c0aAF14dC";
export const OPENSEA_FEE_RECIPIENT = "0x0000a26b00c1F0DF003000390027140000fAa719";
export const OPENSEA_FEE_BPS = 250; // 2.5%

// Platform fee — 0.5% on all trades
export const PLATFORM_FEE_RECIPIENT = "0xe9b7ab8e367be5ac0e0c865136f1907bd73df53e";
export const PLATFORM_FEE_BPS = 50; // 0.5%

export const OPENSEA_ITEM = (id) => `https://opensea.io/item/ethereum/${CONTRACT}/${id}`;
export const BLUR_ITEM = (id) => `https://blur.io/eth/asset/${CONTRACT}/${id}`;
export const ETHERSCAN_TOKEN = (id) => `https://etherscan.io/nft/${CONTRACT}/${id}`;

export const FALLBACK_NFTS = [
  { id: "0", name: "Nakamigos #0", price: null, lastSale: null, rank: 8420, attributes: [{ key: "Type", value: "Human Pale" }, { key: "Mouth", value: "Smile" }, { key: "Hair", value: "Buzzcut" }, { key: "Shirt/Jacket", value: "Hoodie Orange" }] },
  { id: "1", name: "Nakamigos #1", price: null, lastSale: null, rank: 6230, attributes: [{ key: "Type", value: "Human Latte" }, { key: "Mouth", value: "Flat" }, { key: "Hair", value: "Mohawk" }, { key: "Shirt/Jacket", value: "Vest Black" }] },
  { id: "2", name: "Nakamigos #2", price: null, lastSale: null, rank: 12450, attributes: [{ key: "Type", value: "Human Tan" }, { key: "Mouth", value: "Smile" }, { key: "Hair", value: "Short" }, { key: "Shirt/Jacket", value: "Tee White" }] },
  { id: "3", name: "Nakamigos #3", price: null, lastSale: null, rank: 3752, attributes: [{ key: "Type", value: "Robot" }, { key: "Mouth", value: "LED" }, { key: "Hair", value: "Antenna" }, { key: "Shirt/Jacket", value: "Circuit Board" }] },
  { id: "4", name: "Nakamigos #4", price: null, lastSale: null, rank: 14965, attributes: [{ key: "Type", value: "Human Pale" }, { key: "Mouth", value: "Flat" }, { key: "Hair", value: "Dreads" }, { key: "Shirt/Jacket", value: "Hoodie Blue" }] },
  { id: "5", name: "Nakamigos #5", price: null, lastSale: null, rank: 4282, attributes: [{ key: "Type", value: "Zombie" }, { key: "Mouth", value: "Grin" }, { key: "Hair", value: "Messy" }, { key: "Shirt/Jacket", value: "Torn" }] },
  { id: "6", name: "Nakamigos #6", price: null, lastSale: null, rank: 9800, attributes: [{ key: "Type", value: "Human Tan" }, { key: "Mouth", value: "Smile" }, { key: "Hair", value: "Cap" }, { key: "Shirt/Jacket", value: "Polo" }] },
  { id: "7", name: "Nakamigos #7", price: null, lastSale: null, rank: 8558, attributes: [{ key: "Type", value: "Human Latte" }, { key: "Mouth", value: "Open" }, { key: "Hair", value: "Bald" }, { key: "Shirt/Jacket", value: "Suit" }] },
  { id: "8", name: "Nakamigos #8", price: null, lastSale: null, rank: 12945, attributes: [{ key: "Type", value: "Human Pale" }, { key: "Mouth", value: "Flat" }, { key: "Hair", value: "Long" }, { key: "Shirt/Jacket", value: "Flannel" }] },
  { id: "9", name: "Nakamigos #9", price: null, lastSale: null, rank: 6700, attributes: [{ key: "Type", value: "Ape" }, { key: "Mouth", value: "Grin" }, { key: "Hair", value: "None" }, { key: "Shirt/Jacket", value: "Chain" }] },
  { id: "10", name: "Nakamigos #10", price: null, lastSale: null, rank: 11015, attributes: [{ key: "Type", value: "Human Tan" }, { key: "Mouth", value: "Smile" }, { key: "Hair", value: "Afro" }, { key: "Shirt/Jacket", value: "Tee Black" }] },
  { id: "11", name: "Nakamigos #11", price: null, lastSale: null, rank: 19154, attributes: [{ key: "Type", value: "Human Pale" }, { key: "Mouth", value: "Flat" }, { key: "Hair", value: "Spiky" }, { key: "Shirt/Jacket", value: "Jacket Green" }] },
].map(n => ({ ...n, image: null }));

export const FALLBACK_STATS = {
  floor: 0.1048,
  volume: 52200,
  owners: 5238,
  supply: 20000,
};

export const FALLBACK_WHALES = [
  { addr: "0xd8dA...6045", ens: "vitalik.eth", held: 12, act: "Bought 3", time: "4m ago", d: "+3" },
  { addr: "0x1234...aBcD", ens: "franklinisbored.eth", held: 47, act: "Listed 2", time: "11m ago", d: "-2" },
  { addr: "0xBEEF...c0de", ens: "pranksy.eth", held: 89, act: "Swept 8", time: "23m ago", d: "+8" },
  { addr: "0xCAFE...bAbE", ens: "dingaling.eth", held: 156, act: "Transferred 5", time: "1h ago", d: "5" },
  { addr: "0xDEAD...F00D", ens: "punk6529.eth", held: 34, act: "Bid on #7762", time: "2h ago", d: "bid" },
];

export const FALLBACK_ACTIVITY = [
  { type: "sale", token: { id: "11007", name: "#11007" }, price: 0.11, from: "0xd5a1...c442", to: "0x8cFe...91ab", time: Date.now() - 120000, hash: null },
  { type: "sale", token: { id: "16630", name: "#16630" }, price: 0.1101, from: "0xBb22...c1a8", to: "0x13dF...e70b", time: Date.now() - 1860000, hash: null },
  { type: "sale", token: { id: "3183", name: "#3183" }, price: 0.1123, from: "0xfC12...d8e3", to: "0x55Ab...19c0", time: Date.now() - 5400000, hash: null },
  { type: "sale", token: { id: "2894", name: "#2894" }, price: 0.1099, from: "0x8812...eF03", to: "0xBb22...c1a8", time: Date.now() - 9000000, hash: null },
];
