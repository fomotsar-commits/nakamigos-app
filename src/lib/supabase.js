/**
 * Supabase chat backend with localStorage fallback.
 *
 * --- Required Supabase table schema (run this in the SQL editor): ---
 *
 *   CREATE TABLE messages (
 *     id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
 *     author text NOT NULL,
 *     text text NOT NULL CHECK (char_length(text) <= 280),
 *     token_id text,
 *     likes text[] DEFAULT '{}',
 *     created_at timestamptz DEFAULT now()
 *   );
 *
 *   -- Rate-limit: prevent inserts if the same author posted within 5 seconds
 *   CREATE OR REPLACE FUNCTION check_message_rate_limit()
 *   RETURNS TRIGGER AS $$
 *   BEGIN
 *     IF EXISTS (
 *       SELECT 1 FROM messages
 *       WHERE author = NEW.author
 *         AND created_at > now() - interval '5 seconds'
 *     ) THEN
 *       RAISE EXCEPTION 'Rate limit exceeded';
 *     END IF;
 *     RETURN NEW;
 *   END;
 *   $$ LANGUAGE plpgsql;
 *
 *   CREATE TRIGGER rate_limit_messages
 *     BEFORE INSERT ON messages
 *     FOR EACH ROW EXECUTE FUNCTION check_message_rate_limit();
 *
 *   ALTER TABLE messages ENABLE ROW LEVEL SECURITY;
 *
 *   -- Anyone can read messages
 *   CREATE POLICY "Anyone can read" ON messages FOR SELECT USING (true);
 *
 *   -- Anyone can insert (author is stored but not auth-verified; see note below)
 *   CREATE POLICY "Anyone can insert" ON messages FOR INSERT WITH CHECK (
 *     char_length(text) <= 280 AND char_length(author) <= 42
 *   );
 *
 *   -- Updates restricted to the likes column only
 *   -- Use an RPC function for atomic like toggling instead of direct UPDATE
 *   CREATE POLICY "No direct updates" ON messages FOR UPDATE USING (false);
 *
 *   -- Atomic like toggle via RPC (avoids race conditions)
 *   CREATE OR REPLACE FUNCTION toggle_like(msg_id uuid, wallet text)
 *   RETURNS messages AS $$
 *   DECLARE
 *     result messages;
 *   BEGIN
 *     UPDATE messages
 *     SET likes = CASE
 *       WHEN wallet = ANY(likes) THEN array_remove(likes, wallet)
 *       ELSE array_append(likes, wallet)
 *     END
 *     WHERE id = msg_id
 *     RETURNING * INTO result;
 *     RETURN result;
 *   END;
 *   $$ LANGUAGE plpgsql;
 *
 *   -- NOTE: Author identity is NOT cryptographically verified.
 *   -- For production, consider requiring an EIP-4361 (SIWE) signature
 *   -- and verifying it server-side before inserting messages.
 *
 */

import { createClient } from "@supabase/supabase-js";

const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL;
const SUPABASE_ANON_KEY = import.meta.env.VITE_SUPABASE_ANON_KEY;

export const CHAT_ENABLED = !!(SUPABASE_URL && SUPABASE_ANON_KEY);

export const supabase = CHAT_ENABLED
  ? createClient(SUPABASE_URL, SUPABASE_ANON_KEY)
  : null;

/* ── localStorage helpers (fallback) ──────────────────────────────── */

const STORAGE_KEY = "nakamigos_chat";

function loadLocal() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

function saveLocal(msgs) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(msgs));
  } catch {
    /* quota exceeded */
  }
}

/* ── helpers ──────────────────────────────────────────────────────── */

/** Convert a Supabase row to the shape the component expects. */
function rowToMsg(row) {
  return {
    id: row.id,
    author: row.author,
    text: row.text,
    tokenId: row.token_id ?? null,
    likes: row.likes ?? [],
    timestamp: new Date(row.created_at).getTime(),
  };
}

function generateLocalId() {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
}

/* ── API functions ────────────────────────────────────────────────── */

/**
 * Fetch recent messages.
 * @param {{ tokenId?: string, limit?: number, offset?: number }} options
 * @returns {Promise<Array>}
 */
export async function fetchMessages({ tokenId = null, limit = 100, offset = 0 } = {}) {
  if (!CHAT_ENABLED) {
    const all = loadLocal();
    const filtered = tokenId != null
      ? all.filter((m) => m.tokenId === tokenId)
      : all;
    return filtered.slice(offset, offset + limit);
  }

  let query = supabase
    .from("messages")
    .select("*")
    .order("created_at", { ascending: true })
    .range(offset, offset + limit - 1);

  if (tokenId != null) {
    query = query.eq("token_id", tokenId);
  }

  const { data, error } = await query;
  if (error) {
    console.error("[supabase] fetchMessages error:", error);
    return [];
  }
  return (data || []).map(rowToMsg);
}

/**
 * Send a message.
 * @param {{ author: string, text: string, tokenId?: string }} params
 * @returns {Promise<object|null>} The created message, or null on failure.
 */
export async function sendMessage({ author, text, tokenId = null }) {
  author = author?.toLowerCase() || author;
  if (!CHAT_ENABLED) {
    const msg = {
      id: generateLocalId(),
      author,
      text,
      tokenId,
      likes: [],
      timestamp: Date.now(),
    };
    const all = loadLocal();
    all.push(msg);
    saveLocal(all);
    return msg;
  }

  const { data, error } = await supabase
    .from("messages")
    .insert({ author, text, token_id: tokenId })
    .select()
    .single();

  if (error) {
    console.error("[supabase] sendMessage error:", error);
    return null;
  }
  return rowToMsg(data);
}

/**
 * Toggle a like on a message.
 * @param {{ messageId: string, wallet: string }} params
 * @returns {Promise<object|null>}
 */
export async function toggleLike({ messageId, wallet }) {
  wallet = wallet?.toLowerCase() || wallet;
  if (!CHAT_ENABLED) {
    const all = loadLocal();
    const updated = all.map((m) => {
      if (m.id !== messageId) return m;
      const already = m.likes.includes(wallet);
      return {
        ...m,
        likes: already
          ? m.likes.filter((w) => w !== wallet)
          : [...m.likes, wallet],
      };
    });
    saveLocal(updated);
    const msg = updated.find((m) => m.id === messageId);
    return msg || null;
  }

  // Use atomic RPC function to avoid race conditions when
  // multiple users like the same message simultaneously.
  const { data, error } = await supabase
    .rpc("toggle_like", { msg_id: messageId, wallet })
    .single();

  if (error) {
    console.error("[supabase] toggleLike RPC error:", error);
    // Fallback to read-then-write if RPC not available
    const { data: existing, error: fetchErr } = await supabase
      .from("messages")
      .select("likes")
      .eq("id", messageId)
      .single();

    if (fetchErr) {
      console.error("[supabase] toggleLike fetch error:", fetchErr);
      return null;
    }

    const currentLikes = existing.likes || [];
    const already = currentLikes.includes(wallet);
    const newLikes = already
      ? currentLikes.filter((w) => w !== wallet)
      : [...currentLikes, wallet];

    const { data: updated, error: updateErr } = await supabase
      .from("messages")
      .update({ likes: newLikes })
      .eq("id", messageId)
      .select()
      .single();

    if (updateErr) {
      console.error("[supabase] toggleLike update error:", updateErr);
      return null;
    }
    return rowToMsg(updated);
  }
  return rowToMsg(data);
}

/**
 * Subscribe to real-time message inserts and updates.
 * @param {(payload: { eventType: string, new: object, old: object }) => void} callback
 * @returns {{ unsubscribe: () => void }} A handle with an unsubscribe method.
 */
export function subscribeToMessages(callback) {
  if (!CHAT_ENABLED) {
    // No real-time in local mode; return a no-op handle.
    return { unsubscribe: () => {} };
  }

  const channel = supabase
    .channel("messages-realtime")
    .on(
      "postgres_changes",
      { event: "*", schema: "public", table: "messages" },
      (payload) => {
        callback({
          eventType: payload.eventType,
          new: payload.new ? rowToMsg(payload.new) : null,
          old: payload.old ? rowToMsg(payload.old) : null,
        });
      }
    )
    .subscribe();

  return {
    unsubscribe: () => {
      supabase.removeChannel(channel);
    },
  };
}
