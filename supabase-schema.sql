-- ╔══════════════════════════════════════════════════════════════════╗
-- ║  NAKAMIGOS — Full Supabase Schema                              ║
-- ║  Run this ONCE in: Supabase Dashboard → SQL Editor → New Query ║
-- ╚══════════════════════════════════════════════════════════════════╝


-- ═══════════════════════════════════════════════════════════════════
-- 1. COMMUNITY CHAT (messages + likes)
-- ═══════════════════════════════════════════════════════════════════

CREATE TABLE messages (
  id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
  author text NOT NULL,
  text text NOT NULL CHECK (char_length(text) <= 280),
  token_id text,
  likes text[] DEFAULT '{}',
  created_at timestamptz DEFAULT now()
);

-- Rate-limit: prevent same author from posting within 5 seconds
CREATE OR REPLACE FUNCTION check_message_rate_limit()
RETURNS TRIGGER AS $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM messages
    WHERE author = NEW.author
      AND created_at > now() - interval '5 seconds'
  ) THEN
    RAISE EXCEPTION 'Rate limit exceeded';
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER rate_limit_messages
  BEFORE INSERT ON messages
  FOR EACH ROW EXECUTE FUNCTION check_message_rate_limit();

-- Row Level Security
ALTER TABLE messages ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Anyone can read" ON messages
  FOR SELECT USING (true);

CREATE POLICY "Anyone can insert" ON messages
  FOR INSERT WITH CHECK (
    char_length(text) <= 280 AND char_length(author) <= 42
  );

CREATE POLICY "No direct updates" ON messages
  FOR UPDATE USING (false);

-- Atomic like toggle via RPC (avoids race conditions)
CREATE OR REPLACE FUNCTION toggle_like(msg_id uuid, wallet text)
RETURNS messages AS $$
DECLARE
  result messages;
BEGIN
  UPDATE messages
  SET likes = CASE
    WHEN wallet = ANY(likes) THEN array_remove(likes, wallet)
    ELSE array_append(likes, wallet)
  END
  WHERE id = msg_id
  RETURNING * INTO result;
  RETURN result;
END;
$$ LANGUAGE plpgsql;

-- Enable Realtime for live chat updates
ALTER PUBLICATION supabase_realtime ADD TABLE messages;


-- ═══════════════════════════════════════════════════════════════════
-- 2. USER PROFILES
-- ═══════════════════════════════════════════════════════════════════

CREATE TABLE user_profiles (
  wallet text PRIMARY KEY,
  display_name text CHECK (char_length(display_name) <= 32),
  bio text CHECK (char_length(bio) <= 160),
  twitter text CHECK (char_length(twitter) <= 40),
  avatar_url text,
  updated_at timestamptz DEFAULT now()
);

ALTER TABLE user_profiles ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Anyone can read profiles" ON user_profiles
  FOR SELECT USING (true);

CREATE POLICY "Anyone can upsert own profile" ON user_profiles
  FOR INSERT WITH CHECK (true);

CREATE POLICY "Anyone can update own profile" ON user_profiles
  FOR UPDATE USING (true);


-- ═══════════════════════════════════════════════════════════════════
-- 3. FAVORITES (cross-device sync)
-- ═══════════════════════════════════════════════════════════════════

CREATE TABLE user_favorites (
  wallet text NOT NULL,
  token_id text NOT NULL,
  created_at timestamptz DEFAULT now(),
  PRIMARY KEY (wallet, token_id)
);

ALTER TABLE user_favorites ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Anyone can read favorites" ON user_favorites
  FOR SELECT USING (true);

CREATE POLICY "Anyone can insert favorites" ON user_favorites
  FOR INSERT WITH CHECK (true);

CREATE POLICY "Anyone can delete favorites" ON user_favorites
  FOR DELETE USING (true);


-- ═══════════════════════════════════════════════════════════════════
-- 4. WATCHLIST (cross-device sync with target prices)
-- ═══════════════════════════════════════════════════════════════════

CREATE TABLE user_watchlist (
  wallet text NOT NULL,
  token_id text NOT NULL,
  target_price numeric,
  created_at timestamptz DEFAULT now(),
  PRIMARY KEY (wallet, token_id)
);

ALTER TABLE user_watchlist ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Anyone can read watchlist" ON user_watchlist
  FOR SELECT USING (true);

CREATE POLICY "Anyone can insert watchlist" ON user_watchlist
  FOR INSERT WITH CHECK (true);

CREATE POLICY "Anyone can delete watchlist" ON user_watchlist
  FOR DELETE USING (true);


-- ═══════════════════════════════════════════════════════════════════
-- 5. NFT OF THE WEEK VOTES
-- ═══════════════════════════════════════════════════════════════════

CREATE TABLE votes (
  wallet text NOT NULL,
  token_id text NOT NULL,
  week text NOT NULL,
  created_at timestamptz DEFAULT now(),
  PRIMARY KEY (wallet, week)
);

ALTER TABLE votes ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Anyone can read votes" ON votes
  FOR SELECT USING (true);

CREATE POLICY "Anyone can insert votes" ON votes
  FOR INSERT WITH CHECK (true);

CREATE POLICY "Anyone can update own vote" ON votes
  FOR UPDATE USING (true);


-- ═══════════════════════════════════════════════════════════════════
-- 6. TRADE OFFERS (P2P NFT swaps)
-- ═══════════════════════════════════════════════════════════════════

CREATE TABLE trade_offers (
  id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
  from_wallet text NOT NULL,
  to_wallet text NOT NULL,
  from_token_id text NOT NULL,
  to_token_id text NOT NULL,
  eth_offered numeric DEFAULT 0,
  eth_requested numeric DEFAULT 0,
  order_data jsonb,
  signature text,
  status text DEFAULT 'pending' CHECK (status IN ('pending', 'accepted', 'declined', 'cancelled')),
  created_at timestamptz DEFAULT now()
);

ALTER TABLE trade_offers ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Anyone can read trades" ON trade_offers
  FOR SELECT USING (true);

CREATE POLICY "Anyone can create trades" ON trade_offers
  FOR INSERT WITH CHECK (true);

CREATE POLICY "Anyone can update trades" ON trade_offers
  FOR UPDATE USING (true);


-- ═══════════════════════════════════════════════════════════════════
-- ✅ DONE — All 6 tables created with RLS enabled
-- ═══════════════════════════════════════════════════════════════════
