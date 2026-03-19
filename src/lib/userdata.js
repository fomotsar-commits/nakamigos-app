/**
 * Supabase-backed user data persistence with localStorage fallback.
 * Handles favorites, watchlist, and profiles across devices.
 *
 * --- Required Supabase tables (run in SQL editor): ---
 *
 *   CREATE TABLE user_profiles (
 *     wallet text PRIMARY KEY,
 *     display_name text CHECK (char_length(display_name) <= 32),
 *     bio text CHECK (char_length(bio) <= 160),
 *     twitter text CHECK (char_length(twitter) <= 40),
 *     avatar_url text,
 *     updated_at timestamptz DEFAULT now()
 *   );
 *
 *   ALTER TABLE user_profiles ENABLE ROW LEVEL SECURITY;
 *   CREATE POLICY "Anyone can read profiles" ON user_profiles FOR SELECT USING (true);
 *   CREATE POLICY "Anyone can upsert own profile" ON user_profiles FOR INSERT WITH CHECK (true);
 *   CREATE POLICY "Anyone can update own profile" ON user_profiles FOR UPDATE USING (true);
 *
 *   CREATE TABLE user_favorites (
 *     wallet text NOT NULL,
 *     token_id text NOT NULL,
 *     created_at timestamptz DEFAULT now(),
 *     PRIMARY KEY (wallet, token_id)
 *   );
 *
 *   ALTER TABLE user_favorites ENABLE ROW LEVEL SECURITY;
 *   CREATE POLICY "Anyone can read favorites" ON user_favorites FOR SELECT USING (true);
 *   CREATE POLICY "Anyone can insert favorites" ON user_favorites FOR INSERT WITH CHECK (true);
 *   CREATE POLICY "Anyone can delete favorites" ON user_favorites FOR DELETE USING (true);
 *
 *   CREATE TABLE user_watchlist (
 *     wallet text NOT NULL,
 *     token_id text NOT NULL,
 *     target_price numeric,
 *     created_at timestamptz DEFAULT now(),
 *     PRIMARY KEY (wallet, token_id)
 *   );
 *
 *   ALTER TABLE user_watchlist ENABLE ROW LEVEL SECURITY;
 *   CREATE POLICY "Anyone can read watchlist" ON user_watchlist FOR SELECT USING (true);
 *   CREATE POLICY "Anyone can insert watchlist" ON user_watchlist FOR INSERT WITH CHECK (true);
 *   CREATE POLICY "Anyone can delete watchlist" ON user_watchlist FOR DELETE USING (true);
 *
 *   CREATE TABLE votes (
 *     wallet text NOT NULL,
 *     token_id text NOT NULL,
 *     week text NOT NULL,
 *     created_at timestamptz DEFAULT now(),
 *     PRIMARY KEY (wallet, week)
 *   );
 *
 *   ALTER TABLE votes ENABLE ROW LEVEL SECURITY;
 *   CREATE POLICY "Anyone can read votes" ON votes FOR SELECT USING (true);
 *   CREATE POLICY "Anyone can insert votes" ON votes FOR INSERT WITH CHECK (true);
 *   CREATE POLICY "Anyone can update own vote" ON votes FOR UPDATE USING (true);
 *
 */

import { supabase, CHAT_ENABLED } from "./supabase";

const SYNC_ENABLED = CHAT_ENABLED; // reuse same Supabase credentials

// ── Profiles ────────────────────────────────────────────────────────

const PROFILE_CACHE_KEY = "nakamigos_profiles";

function loadProfileCache() {
  try { return JSON.parse(localStorage.getItem(PROFILE_CACHE_KEY) || "{}"); } catch { return {}; }
}

function saveProfileCache(cache) {
  try { localStorage.setItem(PROFILE_CACHE_KEY, JSON.stringify(cache)); } catch { /* quota */ }
}

export async function getProfile(wallet) {
  if (!wallet) return null;
  const lower = wallet.toLowerCase();

  if (!SYNC_ENABLED) {
    const cache = loadProfileCache();
    return cache[lower] || null;
  }

  try {
    const { data, error } = await supabase
      .from("user_profiles")
      .select("*")
      .eq("wallet", lower)
      .single();

    if (error || !data) return null;
    const profile = {
      wallet: data.wallet,
      displayName: data.display_name,
      bio: data.bio,
      twitter: data.twitter,
      avatarUrl: data.avatar_url,
    };

    // Cache locally
    const cache = loadProfileCache();
    cache[lower] = profile;
    saveProfileCache(cache);

    return profile;
  } catch {
    const cache = loadProfileCache();
    return cache[lower] || null;
  }
}

export async function saveProfile(wallet, { displayName, bio, twitter }) {
  if (!wallet) return false;
  const lower = wallet.toLowerCase();

  const profile = { wallet: lower, displayName, bio, twitter };

  // Always save locally -- preserve existing cache fields like avatarUrl
  const cache = loadProfileCache();
  cache[lower] = { ...cache[lower], ...profile };
  saveProfileCache(cache);

  if (!SYNC_ENABLED) return true;

  try {
    const { error } = await supabase
      .from("user_profiles")
      .upsert({
        wallet: lower,
        display_name: displayName || null,
        bio: bio || null,
        twitter: twitter || null,
        updated_at: new Date().toISOString(),
      });

    return !error;
  } catch {
    return false;
  }
}

// ── Favorites ────────────────────────────────────────────────────────

export async function syncFavorites(wallet, localIds) {
  if (!SYNC_ENABLED || !wallet) return localIds;
  const lower = wallet.toLowerCase();

  try {
    const { data } = await supabase
      .from("user_favorites")
      .select("token_id")
      .eq("wallet", lower);

    const remoteIds = (data || []).map(r => r.token_id);
    const merged = [...new Set([...localIds, ...remoteIds])];

    // Push any local-only favorites to remote
    const localOnly = localIds.filter(id => !remoteIds.includes(id));
    if (localOnly.length > 0) {
      await supabase
        .from("user_favorites")
        .upsert(localOnly.map(id => ({ wallet: lower, token_id: id })));
    }

    return merged;
  } catch {
    return localIds;
  }
}

export async function addFavoriteRemote(wallet, tokenId) {
  if (!SYNC_ENABLED || !wallet) return;
  try {
    await supabase.from("user_favorites").upsert({ wallet: wallet.toLowerCase(), token_id: tokenId });
  } catch { /* silent */ }
}

export async function removeFavoriteRemote(wallet, tokenId) {
  if (!SYNC_ENABLED || !wallet) return;
  try {
    await supabase.from("user_favorites").delete().eq("wallet", wallet.toLowerCase()).eq("token_id", tokenId);
  } catch { /* silent */ }
}

// ── Watchlist ────────────────────────────────────────────────────────

export async function syncWatchlist(wallet, localIds) {
  if (!SYNC_ENABLED || !wallet) return localIds;
  const lower = wallet.toLowerCase();

  try {
    const { data } = await supabase
      .from("user_watchlist")
      .select("token_id")
      .eq("wallet", lower);

    const remoteIds = (data || []).map(r => r.token_id);
    return [...new Set([...localIds, ...remoteIds])];
  } catch {
    return localIds;
  }
}

export async function addWatchlistRemote(wallet, tokenId, targetPrice) {
  if (!SYNC_ENABLED || !wallet) return;
  try {
    await supabase.from("user_watchlist").upsert({
      wallet: wallet.toLowerCase(),
      token_id: tokenId,
      target_price: targetPrice || null,
    });
  } catch { /* silent */ }
}

export async function removeWatchlistRemote(wallet, tokenId) {
  if (!SYNC_ENABLED || !wallet) return;
  try {
    await supabase.from("user_watchlist").delete().eq("wallet", wallet.toLowerCase()).eq("token_id", tokenId);
  } catch { /* silent */ }
}

// ── Votes (NFT of the Week) ────────────────────────────────────────

export function getCurrentWeek() {
  const now = new Date();
  // ISO 8601 week calculation — weeks start on Monday, week 1 contains Jan 4
  const d = new Date(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()));
  // Set to nearest Thursday: current date + 4 - current day number (Mon=1..Sun=7)
  const dayNum = d.getUTCDay() || 7; // convert Sun=0 to 7
  d.setUTCDate(d.getUTCDate() + 4 - dayNum);
  const yearStart = new Date(Date.UTC(d.getUTCFullYear(), 0, 1));
  const weekNum = Math.ceil(((d - yearStart) / 86400000 + 1) / 7);
  return `${d.getUTCFullYear()}-W${String(weekNum).padStart(2, "0")}`;
}

export async function castVote(wallet, tokenId) {
  if (!wallet) return false;
  const week = getCurrentWeek();

  if (!SYNC_ENABLED) {
    // localStorage fallback
    try {
      const votes = JSON.parse(localStorage.getItem("nakamigos_votes") || "{}");
      votes[wallet.toLowerCase()] = { tokenId, week };
      localStorage.setItem("nakamigos_votes", JSON.stringify(votes));
      return true;
    } catch { return false; }
  }

  try {
    const { error } = await supabase
      .from("votes")
      .upsert({ wallet: wallet.toLowerCase(), token_id: tokenId, week });
    return !error;
  } catch {
    return false;
  }
}

export async function getWeekVotes(week) {
  if (!week) week = getCurrentWeek();

  if (!SYNC_ENABLED) {
    try {
      const votes = JSON.parse(localStorage.getItem("nakamigos_votes") || "{}");
      const weekVotes = {};
      for (const [, v] of Object.entries(votes)) {
        if (v.week === week) {
          weekVotes[v.tokenId] = (weekVotes[v.tokenId] || 0) + 1;
        }
      }
      return weekVotes;
    } catch { return {}; }
  }

  try {
    const { data } = await supabase
      .from("votes")
      .select("token_id")
      .eq("week", week);

    const tally = {};
    for (const row of (data || [])) {
      tally[row.token_id] = (tally[row.token_id] || 0) + 1;
    }
    return tally;
  } catch {
    return {};
  }
}

export async function getUserVote(wallet, week) {
  if (!wallet) return null;
  if (!week) week = getCurrentWeek();

  if (!SYNC_ENABLED) {
    try {
      const votes = JSON.parse(localStorage.getItem("nakamigos_votes") || "{}");
      const v = votes[wallet.toLowerCase()];
      return v?.week === week ? v.tokenId : null;
    } catch { return null; }
  }

  try {
    const { data } = await supabase
      .from("votes")
      .select("token_id")
      .eq("wallet", wallet.toLowerCase())
      .eq("week", week)
      .single();
    return data?.token_id || null;
  } catch {
    return null;
  }
}

// ── Trade Offers ────────────────────────────────────────────────────

const TRADES_CACHE_KEY = "nakamigos_trades";

function loadTradesCache() {
  try { return JSON.parse(localStorage.getItem(TRADES_CACHE_KEY) || "[]"); } catch { return []; }
}

function saveTradesCache(trades) {
  try { localStorage.setItem(TRADES_CACHE_KEY, JSON.stringify(trades)); } catch { /* quota */ }
}

export async function createTradeOffer(fromWallet, { fromTokenId, toTokenId, toWallet, ethOffered, ethRequested, orderData, signature }) {
  if (!fromWallet) return null;
  const lower = fromWallet.toLowerCase();

  const trade = {
    id: crypto.randomUUID ? crypto.randomUUID() : `${Date.now()}-${Math.random().toString(36).slice(2)}`,
    from_wallet: lower,
    to_wallet: toWallet.toLowerCase(),
    from_token_id: fromTokenId,
    to_token_id: toTokenId,
    eth_offered: ethOffered || 0,
    eth_requested: ethRequested || 0,
    order_data: orderData || null,
    signature: signature || null,
    status: "pending",
    created_at: new Date().toISOString(),
  };

  if (!SYNC_ENABLED) {
    const trades = loadTradesCache();
    trades.push(trade);
    saveTradesCache(trades);
    return trade;
  }

  try {
    const { data, error } = await supabase
      .from("trade_offers")
      .insert({
        from_wallet: lower,
        to_wallet: toWallet.toLowerCase(),
        from_token_id: fromTokenId,
        to_token_id: toTokenId,
        eth_offered: ethOffered || 0,
        eth_requested: ethRequested || 0,
        order_data: orderData || null,
        signature: signature || null,
      })
      .select()
      .single();

    if (error) throw error;
    return data;
  } catch {
    // Fallback to local
    const trades = loadTradesCache();
    trades.push(trade);
    saveTradesCache(trades);
    return trade;
  }
}

export async function getIncomingTrades(wallet) {
  if (!wallet) return [];
  const lower = wallet.toLowerCase();

  if (!SYNC_ENABLED) {
    const trades = loadTradesCache();
    return trades.filter(t => t.to_wallet === lower && t.status === "pending");
  }

  try {
    const { data, error } = await supabase
      .from("trade_offers")
      .select("*")
      .eq("to_wallet", lower)
      .eq("status", "pending")
      .order("created_at", { ascending: false });

    if (error) throw error;
    return data || [];
  } catch {
    const trades = loadTradesCache();
    return trades.filter(t => t.to_wallet === lower && t.status === "pending");
  }
}

export async function getOutgoingTrades(wallet) {
  if (!wallet) return [];
  const lower = wallet.toLowerCase();

  if (!SYNC_ENABLED) {
    const trades = loadTradesCache();
    return trades.filter(t => t.from_wallet === lower);
  }

  try {
    const { data, error } = await supabase
      .from("trade_offers")
      .select("*")
      .eq("from_wallet", lower)
      .order("created_at", { ascending: false });

    if (error) throw error;
    return data || [];
  } catch {
    const trades = loadTradesCache();
    return trades.filter(t => t.from_wallet === lower);
  }
}

export async function updateTradeStatus(tradeId, status) {
  if (!tradeId) return false;

  if (!SYNC_ENABLED) {
    const trades = loadTradesCache();
    const idx = trades.findIndex(t => t.id === tradeId);
    if (idx >= 0) {
      trades[idx].status = status;
      saveTradesCache(trades);
    }
    return true;
  }

  try {
    const { error } = await supabase
      .from("trade_offers")
      .update({ status })
      .eq("id", tradeId);

    if (error) throw error;
    return true;
  } catch {
    // Fallback to local
    const trades = loadTradesCache();
    const idx = trades.findIndex(t => t.id === tradeId);
    if (idx >= 0) {
      trades[idx].status = status;
      saveTradesCache(trades);
    }
    return false;
  }
}
