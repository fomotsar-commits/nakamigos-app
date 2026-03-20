// Vercel Serverless Function — proxies OpenSea requests to hide API key
const OPENSEA_KEY = process.env.OPENSEA_API_KEY || "";

// Whitelist allowed API paths to prevent abuse
const ALLOWED_PATHS = new Set([
  "listings/collection/nakamigos/best",
  "collections/nakamigos/stats",
  "listings/fulfillment_data",
  "offers/collection/nakamigos",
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

  const { path, ...params } = req.query;

  if (!path || !ALLOWED_PATHS.has(path)) {
    return res.status(400).json({ error: "Invalid or missing path" });
  }

  try {
    const url = new URL(`https://api.opensea.io/api/v2/${path}`);
    Object.entries(params).forEach(([k, v]) => {
      if (v != null && v !== "" && k !== "path") url.searchParams.set(k, String(v));
    });

    const headers = { Accept: "application/json" };
    if (OPENSEA_KEY) headers["x-api-key"] = OPENSEA_KEY;

    let fetchOpts = { headers };
    if (req.method === "POST") {
      fetchOpts.method = "POST";
      fetchOpts.headers["Content-Type"] = "application/json";
      fetchOpts.body = JSON.stringify(req.body);
    }

    const response = await fetch(url.toString(), fetchOpts);
    const data = await response.json();

    res.setHeader("Cache-Control", "s-maxage=15, stale-while-revalidate=30");
    return res.status(response.status).json(data);
  } catch (err) {
    return res.status(500).json({ error: "Proxy fetch failed" });
  }
}
