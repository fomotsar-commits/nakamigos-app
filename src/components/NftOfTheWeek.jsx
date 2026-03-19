import { useState, useEffect, useMemo, useCallback } from "react";
import NftImage from "./NftImage";
import { castVote, getWeekVotes, getUserVote, getCurrentWeek } from "../lib/userdata";

export default function NftOfTheWeek({ tokens, wallet, addToast, holderTier }) {
  const [votes, setVotes] = useState({});
  const [userVote, setUserVote] = useState(null);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");
  const [voting, setVoting] = useState(false);

  const currentWeek = useMemo(() => getCurrentWeek(), []);
  const weekLabel = useMemo(() => {
    // getCurrentWeek returns "2026-W12" format string
    const parts = currentWeek.split("-W");
    return `Week ${parseInt(parts[1], 10)}, ${parts[0]}`;
  }, [currentWeek]);

  const fetchVotes = useCallback(async () => {
    try {
      const [weekVotes, existingVote] = await Promise.all([
        getWeekVotes(),
        wallet ? getUserVote(wallet) : Promise.resolve(null),
      ]);
      setVotes(weekVotes || {});
      setUserVote(existingVote || null);
    } catch (err) {
      console.error("Failed to fetch votes:", err);
    } finally {
      setLoading(false);
    }
  }, [wallet]);

  useEffect(() => {
    fetchVotes();
  }, [fetchVotes]);

  const topFive = useMemo(() => {
    const entries = Object.entries(votes)
      .map(([tokenId, count]) => ({ tokenId, count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 5);

    return entries.map((entry) => {
      const nft = tokens.find((t) => String(t.id) === String(entry.tokenId));
      return { ...entry, nft };
    });
  }, [votes, tokens]);

  const searchResult = useMemo(() => {
    if (!searchQuery.trim()) return null;
    const q = searchQuery.trim().replace(/^#/, "");
    return tokens.find((t) => String(t.id) === q) || null;
  }, [searchQuery, tokens]);

  const handleVote = async (tokenId) => {
    if (!wallet || !holderTier || voting) return;
    setVoting(true);
    try {
      await castVote(wallet, tokenId);
      addToast(`Voted for #${tokenId}!`, "success");
      await fetchVotes();
    } catch (err) {
      addToast(err.message || "Vote failed", "error");
    } finally {
      setVoting(false);
    }
  };

  const isHolder = wallet && holderTier;

  // --- styles ---
  const containerStyle = {
    background: "var(--card)",
    border: "1px solid var(--border)",
    borderRadius: 12,
    padding: 20,
    maxWidth: 420,
  };

  const headerStyle = {
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 16,
  };

  const titleStyle = {
    fontFamily: "var(--pixel)",
    fontSize: 13,
    color: "var(--text)",
    letterSpacing: "0.08em",
    textTransform: "uppercase",
  };

  const weekStyle = {
    fontFamily: "var(--mono)",
    fontSize: 10,
    color: "var(--text-dim)",
    letterSpacing: "0.06em",
  };

  const cardStyle = {
    display: "flex",
    alignItems: "center",
    gap: 10,
    padding: "8px 10px",
    borderRadius: 8,
    border: "1px solid var(--border)",
    background: "var(--surface)",
    marginBottom: 6,
  };

  const thumbStyle = {
    width: 48,
    height: 48,
    borderRadius: 6,
    objectFit: "cover",
    flexShrink: 0,
  };

  const nameStyle = {
    fontFamily: "var(--display)",
    fontSize: 13,
    fontWeight: 600,
    color: "var(--text)",
    flex: 1,
    minWidth: 0,
    overflow: "hidden",
    textOverflow: "ellipsis",
    whiteSpace: "nowrap",
  };

  const voteCountStyle = {
    fontFamily: "var(--mono)",
    fontSize: 11,
    color: "var(--text-dim)",
    minWidth: 40,
    textAlign: "right",
  };

  const btnBase = {
    fontFamily: "var(--pixel)",
    fontSize: 10,
    border: "1px solid var(--border)",
    borderRadius: 6,
    padding: "4px 10px",
    cursor: "pointer",
    letterSpacing: "0.04em",
    transition: "all 0.15s ease",
  };

  const voteBtnStyle = {
    ...btnBase,
    background: "var(--naka-blue)",
    color: "#fff",
    borderColor: "var(--naka-blue)",
    opacity: voting ? 0.6 : 1,
  };

  const disabledBtnStyle = {
    ...btnBase,
    background: "transparent",
    color: "var(--text-muted)",
    cursor: "not-allowed",
    opacity: 0.5,
  };

  const searchInputStyle = {
    width: "100%",
    fontFamily: "var(--mono)",
    fontSize: 12,
    padding: "8px 10px",
    borderRadius: 8,
    border: "1px solid var(--border)",
    background: "var(--surface)",
    color: "var(--text)",
    outline: "none",
    marginBottom: 12,
    boxSizing: "border-box",
  };

  const holderBadgeStyle = {
    fontFamily: "var(--pixel)",
    fontSize: 8,
    background: "var(--border)",
    color: "var(--text-muted)",
    borderRadius: 4,
    padding: "2px 6px",
    letterSpacing: "0.06em",
    textTransform: "uppercase",
  };

  const crownStyle = {
    fontSize: 16,
    marginRight: 4,
    filter: "drop-shadow(0 0 4px var(--gold))",
  };

  const communityPickStyle = {
    fontFamily: "var(--pixel)",
    fontSize: 8,
    color: "var(--gold)",
    letterSpacing: "0.06em",
    textTransform: "uppercase",
  };

  const userVoteStyle = {
    fontFamily: "var(--mono)",
    fontSize: 11,
    color: "var(--green)",
    textAlign: "center",
    padding: "8px 0",
  };

  // --- loading state ---
  if (loading) {
    return (
      <div style={containerStyle}>
        <div style={headerStyle}>
          <span style={titleStyle}>NFT of the Week</span>
          <span style={weekStyle}>{weekLabel}</span>
        </div>
        <div style={{ textAlign: "center", padding: "24px 0" }}>
          <div
            style={{
              fontFamily: "var(--mono)",
              fontSize: 11,
              color: "var(--text-muted)",
              animation: "pulse 1.5s ease-in-out infinite",
            }}
          >
            Loading votes...
          </div>
        </div>
      </div>
    );
  }

  return (
    <div style={containerStyle}>
      {/* Header */}
      <div style={headerStyle}>
        <span style={titleStyle}>NFT of the Week</span>
        <span style={weekStyle}>{weekLabel}</span>
      </div>

      {/* User vote status */}
      {userVote && (
        <div style={userVoteStyle}>
          You voted for #{userVote}
        </div>
      )}

      {/* Top 5 leaderboard */}
      <div style={{ marginBottom: 14 }}>
        {topFive.length === 0 && (
          <div
            style={{
              fontFamily: "var(--mono)",
              fontSize: 11,
              color: "var(--text-muted)",
              textAlign: "center",
              padding: "16px 0",
            }}
          >
            No votes yet this week. Be the first!
          </div>
        )}
        {topFive.map((entry, idx) => {
          const isFirst = idx === 0;
          return (
            <div
              key={entry.tokenId}
              style={{
                ...cardStyle,
                borderColor: isFirst ? "var(--gold)" : "var(--border)",
              }}
            >
              {/* Rank / Crown */}
              <div style={{ width: 22, textAlign: "center", flexShrink: 0 }}>
                {isFirst ? (
                  <span style={crownStyle} title="Community Pick">
                    {"\uD83D\uDC51"}
                  </span>
                ) : (
                  <span
                    style={{
                      fontFamily: "var(--mono)",
                      fontSize: 11,
                      color: "var(--text-muted)",
                    }}
                  >
                    {idx + 1}
                  </span>
                )}
              </div>

              {/* Thumbnail */}
              {entry.nft ? (
                <NftImage nft={entry.nft} style={thumbStyle} />
              ) : (
                <div
                  style={{
                    ...thumbStyle,
                    background: "var(--border)",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    fontFamily: "var(--mono)",
                    fontSize: 9,
                    color: "var(--text-muted)",
                  }}
                >
                  #{entry.tokenId}
                </div>
              )}

              {/* Name + Community Pick label */}
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={nameStyle}>
                  {entry.nft ? entry.nft.name : `#${entry.tokenId}`}
                </div>
                {isFirst && <div style={communityPickStyle}>Community Pick</div>}
              </div>

              {/* Vote count */}
              <div style={voteCountStyle}>
                {entry.count} {entry.count === 1 ? "vote" : "votes"}
              </div>
            </div>
          );
        })}
      </div>

      {/* Vote section */}
      {wallet && (
        <div>
          <div
            style={{
              fontFamily: "var(--mono)",
              fontSize: 9,
              color: "var(--text-dim)",
              letterSpacing: "0.06em",
              textTransform: "uppercase",
              marginBottom: 6,
            }}
          >
            Cast Your Vote
          </div>

          {!isHolder && (
            <div
              style={{
                display: "flex",
                alignItems: "center",
                gap: 8,
                marginBottom: 10,
              }}
            >
              <span style={holderBadgeStyle}>Holder Exclusive</span>
            </div>
          )}

          {!userVote && (
            <>
              <input
                type="text"
                placeholder="Search by token ID (e.g. 1234)"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                style={searchInputStyle}
                disabled={!isHolder}
              />

              {searchResult && (
                <div style={{ ...cardStyle, marginBottom: 0 }}>
                  <NftImage nft={searchResult} style={thumbStyle} />
                  <div style={nameStyle}>{searchResult.name}</div>
                  {isHolder ? (
                    <button
                      style={voteBtnStyle}
                      onClick={() => handleVote(searchResult.id)}
                      disabled={voting}
                    >
                      {voting ? "..." : "Vote"}
                    </button>
                  ) : (
                    <button style={disabledBtnStyle} disabled>
                      Vote
                    </button>
                  )}
                </div>
              )}

              {searchQuery.trim() && !searchResult && (
                <div
                  style={{
                    fontFamily: "var(--mono)",
                    fontSize: 11,
                    color: "var(--text-muted)",
                    textAlign: "center",
                    padding: "8px 0",
                  }}
                >
                  No NFT found for "{searchQuery.trim()}"
                </div>
              )}
            </>
          )}
        </div>
      )}
    </div>
  );
}
