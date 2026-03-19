import { useEffect } from "react";

const SHORTCUTS = [
  ["Navigation", [
    ["j / k", "Next / previous item"],
    ["Enter", "Open selected item"],
    ["Escape", "Close modal / deselect"],
    ["g", "Go to Gallery"],
    ["1–9, 0", "Switch tabs"],
  ]],
  ["Actions", [
    ["f", "Toggle favorite"],
    ["c", "Add to cart"],
    ["s or /", "Focus search"],
    ["m", "Toggle sound"],
    ["?", "Toggle this help"],
  ]],
];

const overlayStyle = {
  position: "fixed",
  inset: 0,
  zIndex: 10000,
  background: "rgba(0,0,0,0.75)",
  backdropFilter: "blur(12px)",
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
  animation: "fadeIn 0.15s ease-out",
};

const panelStyle = {
  background: "var(--surface, #111)",
  border: "1px solid var(--border, #333)",
  borderRadius: 16,
  padding: "32px 40px",
  maxWidth: 520,
  width: "90vw",
  boxShadow: "0 0 60px rgba(200,168,80,0.15)",
};

const titleStyle = {
  fontFamily: "var(--pixel)",
  fontSize: 11,
  color: "var(--gold, #c8a850)",
  letterSpacing: "0.08em",
  marginBottom: 24,
  textAlign: "center",
};

const sectionStyle = {
  fontFamily: "var(--pixel)",
  fontSize: 8,
  color: "var(--naka-blue, #6fa8dc)",
  letterSpacing: "0.06em",
  marginTop: 20,
  marginBottom: 10,
  textTransform: "uppercase",
};

const rowStyle = {
  display: "flex",
  alignItems: "center",
  justifyContent: "space-between",
  padding: "6px 0",
  borderBottom: "1px solid rgba(255,255,255,0.04)",
};

const keyStyle = {
  fontFamily: "var(--mono)",
  fontSize: 11,
  color: "var(--text, #fff)",
  background: "rgba(255,255,255,0.06)",
  border: "1px solid rgba(255,255,255,0.1)",
  borderRadius: 6,
  padding: "3px 8px",
  minWidth: 28,
  textAlign: "center",
  display: "inline-block",
};

const descStyle = {
  fontFamily: "var(--mono)",
  fontSize: 11,
  color: "var(--text-muted, #888)",
};

export default function KeyboardHelp({ onClose }) {
  useEffect(() => {
    const handle = (e) => {
      if (e.key === "Escape" || e.key === "?") {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener("keydown", handle);
    return () => window.removeEventListener("keydown", handle);
  }, [onClose]);

  return (
    <div style={overlayStyle} onClick={onClose}>
      <div style={panelStyle} onClick={(e) => e.stopPropagation()}>
        <div style={titleStyle}>KEYBOARD SHORTCUTS</div>
        {SHORTCUTS.map(([section, keys]) => (
          <div key={section}>
            <div style={sectionStyle}>{section}</div>
            {keys.map(([key, desc]) => (
              <div key={key} style={rowStyle}>
                <span style={keyStyle}>{key}</span>
                <span style={descStyle}>{desc}</span>
              </div>
            ))}
          </div>
        ))}
        <div style={{ textAlign: "center", marginTop: 24, fontFamily: "var(--mono)", fontSize: 10, color: "var(--text-muted)" }}>
          Press <span style={keyStyle}>?</span> or <span style={keyStyle}>Esc</span> to close
        </div>
      </div>
    </div>
  );
}
