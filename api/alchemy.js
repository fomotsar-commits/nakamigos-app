// Vercel Serverless Function — proxies Alchemy requests to hide API key
const ALCHEMY_KEY = process.env.ALCHEMY_API_KEY || "demo";
const BASE = `https://eth-mainnet.g.alchemy.com/nft/v3/${ALCHEMY_KEY}`;

// Whitelist allowed endpoints to prevent abuse
const ALLOWED_ENDPOINTS = new Set([
  "getNFTsForContract",
  "getFloorPrice",
  "getContractMetadata",
  "getOwnersForContract",
  "getNFTSales",
  "getNFTsForOwner",
  "getNFTMetadata",
  "getNFTMetadataBatch",
]);

const ALLOWED_ORIGIN = process.env.ALLOWED_ORIGIN || "https://nakamigos.gallery";

export default async function handler(req, res) {
  const origin = req.headers.origin || "";
  const ALLOWED_ORIGINS = new Set([
    "http://localhost:8742",
    "http://localhost:3000",
    "http://localhost:5173",
    "https://nakamigos.gallery",
    "https://www.nakamigos.gallery",
  ]);
  const isAllowed = ALLOWED_ORIGINS.has(origin);

  res.setHeader("Access-Control-Allow-Origin", isAllowed ? origin : ALLOWED_ORIGIN);
  res.setHeader("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type");
  if (req.method === "OPTIONS") return res.status(200).end();

  const { endpoint, ...params } = req.query;

  if (!endpoint || !ALLOWED_ENDPOINTS.has(endpoint)) {
    return res.status(400).json({ error: "Invalid or missing endpoint" });
  }

  try {
    const url = new URL(`${BASE}/${endpoint}`);
    Object.entries(params).forEach(([k, v]) => {
      if (v != null && v !== "") url.searchParams.set(k, String(v));
    });

    let fetchOpts = { headers: { Accept: "application/json" } };
    if (req.method === "POST") {
      fetchOpts.method = "POST";
      fetchOpts.headers["Content-Type"] = "application/json";
      fetchOpts.body = JSON.stringify(req.body);
    }

    const response = await fetch(url.toString(), fetchOpts);
    const data = await response.json();

    res.setHeader("Cache-Control", "s-maxage=30, stale-while-revalidate=60");
    return res.status(response.status).json(data);
  } catch (err) {
    return res.status(500).json({ error: "Proxy fetch failed" });
  }
}
