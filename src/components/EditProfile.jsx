import { useState, useEffect, useCallback } from "react";
import { getProfile, saveProfile } from "../lib/userdata";

/* Deterministic gradient avatar from wallet address */
function walletHue(addr) {
  if (!addr) return 200;
  const hex = addr.slice(2, 10);
  return parseInt(hex, 16) % 360;
}
function walletHue2(addr) {
  if (!addr) return 40;
  const hex = addr.slice(10, 18);
  return parseInt(hex, 16) % 360;
}

export default function EditProfile({ wallet, onClose, addToast, onSave }) {
  const [displayName, setDisplayName] = useState("");
  const [bio, setBio] = useState("");
  const [twitter, setTwitter] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  // Load existing profile
  useEffect(() => {
    if (!wallet) return;
    let cancelled = false;
    (async () => {
      try {
        const p = await getProfile(wallet);
        if (cancelled) return;
        if (p) {
          setDisplayName(p.displayName || "");
          setBio(p.bio || "");
          setTwitter(p.twitter || "");
        }
      } catch (err) {
        console.error("Failed to load profile:", err);
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => { cancelled = true; };
  }, [wallet]);

  // Close on Escape
  useEffect(() => {
    const h = (e) => { if (e.key === "Escape") onClose(); };
    window.addEventListener("keydown", h);
    return () => window.removeEventListener("keydown", h);
  }, [onClose]);

  const handleTwitterChange = useCallback((e) => {
    let val = e.target.value;
    // strip leading @ if user types it, we auto-prepend
    val = val.replace(/^@/, "");
    if (val.length <= 40) setTwitter(val);
  }, []);

  const handleSave = useCallback(async () => {
    if (!wallet) return;
    setSaving(true);
    try {
      await saveProfile(wallet, {
        displayName: displayName.trim(),
        bio: bio.trim(),
        twitter: twitter.trim(),
      });
      addToast?.("Profile saved", "success");
      onSave?.();
      onClose();
    } catch (err) {
      console.error("Save profile error:", err);
      addToast?.(err.message || "Failed to save profile", "error");
    } finally {
      setSaving(false);
    }
  }, [wallet, displayName, bio, twitter, addToast, onSave, onClose]);

  const h1 = walletHue(wallet);
  const h2 = walletHue2(wallet);

  return (
    <div className="modal-bg" onClick={onClose} style={{ zIndex: 1100 }}>
      <div
        onClick={(e) => e.stopPropagation()}
        style={{
          background: "var(--card)", border: "1px solid var(--border)",
          borderRadius: 14, maxWidth: 420, width: "90%", margin: "auto",
          padding: "28px 24px", position: "relative",
        }}
      >
        {/* Close button */}
        <button
          onClick={onClose}
          style={{
            position: "absolute", top: 12, right: 14, background: "none",
            border: "none", color: "var(--text-dim)", fontSize: 18, cursor: "pointer",
          }}
        >{"\u2715"}</button>

        {/* Type label */}
        <div style={{
          fontFamily: "var(--pixel)", fontSize: 10, color: "var(--naka-blue)",
          letterSpacing: "0.1em", marginBottom: 6,
        }}>
          EDIT PROFILE
        </div>

        {/* Title */}
        <div style={{
          fontFamily: "var(--display)", fontSize: 18, fontWeight: 600,
          color: "var(--text)", marginBottom: 20,
        }}>
          Your Profile
        </div>

        {loading ? (
          <div style={{
            textAlign: "center", padding: "40px 0",
            fontFamily: "var(--mono)", fontSize: 12, color: "var(--text-dim)",
          }}>
            Loading profile...
          </div>
        ) : (
          <>
            {/* Avatar */}
            <div style={{ display: "flex", justifyContent: "center", marginBottom: 20 }}>
              <div style={{
                width: 72, height: 72, borderRadius: "50%",
                background: `linear-gradient(135deg, hsl(${h1},65%,55%), hsl(${h2},65%,45%))`,
                border: "2px solid var(--border)",
                display: "flex", alignItems: "center", justifyContent: "center",
                fontFamily: "var(--display)", fontSize: 24, fontWeight: 700,
                color: "#fff", textShadow: "0 1px 3px rgba(0,0,0,0.4)",
              }}>
                {(displayName || wallet || "?").slice(0, 2).toUpperCase()}
              </div>
            </div>

            {/* Display Name */}
            <div style={{ marginBottom: 16 }}>
              <label style={{
                fontFamily: "var(--mono)", fontSize: 10, color: "var(--text-dim)",
                letterSpacing: "0.06em", display: "block", marginBottom: 6,
              }}>
                DISPLAY NAME
              </label>
              <input
                type="text"
                value={displayName}
                onChange={(e) => { if (e.target.value.length <= 32) setDisplayName(e.target.value); }}
                placeholder="Enter display name"
                maxLength={32}
                style={{
                  width: "100%", boxSizing: "border-box",
                  background: "rgba(0,0,0,0.3)", border: "1px solid var(--border)",
                  borderRadius: 8, padding: "10px 14px",
                  fontFamily: "var(--mono)", fontSize: 14, color: "var(--text)",
                  outline: "none",
                }}
              />
            </div>

            {/* Bio */}
            <div style={{ marginBottom: 16 }}>
              <div style={{
                display: "flex", justifyContent: "space-between", alignItems: "baseline",
                marginBottom: 6,
              }}>
                <label style={{
                  fontFamily: "var(--mono)", fontSize: 10, color: "var(--text-dim)",
                  letterSpacing: "0.06em",
                }}>
                  BIO
                </label>
                <span style={{
                  fontFamily: "var(--mono)", fontSize: 10,
                  color: bio.length > 140 ? "var(--gold)" : "var(--text-muted)",
                }}>
                  {bio.length}/160
                </span>
              </div>
              <textarea
                value={bio}
                onChange={(e) => { if (e.target.value.length <= 160) setBio(e.target.value); }}
                placeholder="Tell us about yourself"
                maxLength={160}
                rows={3}
                style={{
                  width: "100%", boxSizing: "border-box", resize: "vertical",
                  background: "rgba(0,0,0,0.3)", border: "1px solid var(--border)",
                  borderRadius: 8, padding: "10px 14px",
                  fontFamily: "var(--mono)", fontSize: 13, color: "var(--text)",
                  outline: "none", lineHeight: 1.5,
                }}
              />
            </div>

            {/* Twitter */}
            <div style={{ marginBottom: 24 }}>
              <label style={{
                fontFamily: "var(--mono)", fontSize: 10, color: "var(--text-dim)",
                letterSpacing: "0.06em", display: "block", marginBottom: 6,
              }}>
                TWITTER
              </label>
              <div style={{
                display: "flex", alignItems: "center", gap: 0,
                background: "rgba(0,0,0,0.3)", border: "1px solid var(--border)",
                borderRadius: 8, overflow: "hidden",
              }}>
                <span style={{
                  padding: "10px 0 10px 14px",
                  fontFamily: "var(--mono)", fontSize: 14, color: "var(--text-muted)",
                  userSelect: "none",
                }}>@</span>
                <input
                  type="text"
                  value={twitter}
                  onChange={handleTwitterChange}
                  placeholder="handle"
                  maxLength={40}
                  style={{
                    flex: 1, background: "transparent", border: "none", outline: "none",
                    padding: "10px 14px 10px 4px",
                    fontFamily: "var(--mono)", fontSize: 14, color: "var(--text)",
                  }}
                />
              </div>
            </div>

            {/* Save button */}
            <button
              className="btn-primary"
              onClick={handleSave}
              disabled={saving}
              style={{
                width: "100%", opacity: saving ? 0.6 : 1,
                cursor: saving ? "not-allowed" : "pointer",
              }}
            >
              {saving ? "Saving..." : "Save Profile"}
            </button>
          </>
        )}
      </div>
    </div>
  );
}
