function formatVol(n) {
  if (n == null) return "\u2014";
  if (n >= 1000) return `${(n / 1000).toFixed(1)}K`;
  return n.toLocaleString();
}

const ROADMAP = [
  { phase: "PHASE 01", title: "Genesis", status: "complete", items: ["20,000 Nakamigos minted", "Community Discord & Twitter", "OpenSea & Blur listings", "Commercial rights granted"] },
  { phase: "PHASE 02", title: "Ecosystem", status: "complete", items: ["CLOAKS companion collection", "Crypto Trading Cards launch", "Gaming rights expansion", "Hal Froggy Bobblehead"] },
  { phase: "PHASE 03", title: "Expansion", status: "active", items: ["Fukuhedrons on Bitcoin", "Cross-chain bridges", "Community governance", "Merch & IRL events"] },
  { phase: "PHASE 04", title: "Future", status: "upcoming", items: ["Metaverse integration", "Interactive experiences", "Collaborative art", "Ecosystem partnerships"] },
];

const TEAM = [
  { name: "HiFo Labs", role: "Creator Studio", desc: "Building the Nakamigos ecosystem and beyond" },
  { name: "Nakamigos DAO", role: "Community", desc: "Decentralized governance by holders" },
  { name: "Open Source", role: "Gallery", desc: "Community-built gallery and tools" },
];

export default function About({ stats }) {
  return (
    <section className="about-section">
      {/* Hero */}
      <div className="about-hero">
        <div className="pixel-badge" style={{ marginBottom: 16 }}>ABOUT</div>
        <h2 style={{ fontFamily: "var(--pixel)", fontSize: 18, color: "var(--naka-blue)", marginBottom: 12, letterSpacing: "0.04em" }}>
          NAKAMIGOS
        </h2>
        <div style={{ width: 60, height: 3, background: "linear-gradient(90deg, var(--naka-blue), transparent)", marginBottom: 28, borderRadius: 2 }} />

        <div style={{ fontFamily: "var(--display)", fontSize: 15, color: "var(--text-dim)", lineHeight: 1.9, display: "flex", flexDirection: "column", gap: 20, maxWidth: 700 }}>
          <p>20,000 unique crypto investors on the blockchain with commercial rights. Created by HiFo Labs.</p>
          <p>Nakamigos holders are granted the same commercial rights as Yuga Labs provided for CryptoPunks.</p>
          <p>
            The HiFo Labs ecosystem includes Nakamigos, Nakamigos-CLOAKS with worldwide gaming and commercial
            rights, Crypto Trading Cards (1880{"\u2013"}1979), Hal Froggy Bobblehead, and Fukuhedrons on Bitcoin.
          </p>
        </div>
      </div>

      {/* Live Stats */}
      {stats && (
        <div style={{ marginTop: 36, display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(140px, 1fr))", gap: 12 }}>
          {[
            { label: "Floor Price", value: stats.floor, suffix: " ETH", color: "var(--gold)" },
            { label: "All-Time Volume", value: formatVol(stats.volume), suffix: " ETH", color: "var(--naka-blue)" },
            { label: "Owners", value: stats.owners?.toLocaleString(), suffix: "", color: "var(--green)" },
            { label: "Total Sales", value: formatVol(stats.totalSales), suffix: "", color: "var(--purple)" },
            { label: "Avg Price", value: stats.avgPrice, suffix: " ETH", color: "var(--text-dim)" },
            { label: "24h Volume", value: stats.volume24h, suffix: " ETH", color: stats.volume24h > 0 ? "var(--green)" : "var(--text-dim)" },
          ].filter(s => s.value != null && s.value !== "\u2014").map(({ label, value, suffix, color }) => (
            <div key={label} className="about-stat-card">
              <div style={{ fontFamily: "var(--mono)", fontSize: 9, color: "var(--text-muted)", letterSpacing: "0.08em", marginBottom: 6 }}>{label.toUpperCase()}</div>
              <div style={{ fontFamily: "var(--display)", fontSize: 18, fontWeight: 600, color }}>
                {value}{suffix}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Roadmap */}
      <div className="about-roadmap">
        <h3 style={{ fontFamily: "var(--pixel)", fontSize: 11, color: "var(--naka-blue)", letterSpacing: "0.06em", marginBottom: 24 }}>
          ROADMAP
        </h3>
        <div className="roadmap-grid">
          {ROADMAP.map((phase) => (
            <div key={phase.phase} className={`roadmap-card ${phase.status}`}>
              <div className="roadmap-phase">{phase.phase}</div>
              <div className="roadmap-title">{phase.title}</div>
              <div className={`roadmap-status ${phase.status}`}>
                {phase.status === "complete" ? "\u2713 Complete" : phase.status === "active" ? "\u25CF Active" : "\u25CB Upcoming"}
              </div>
              <ul className="roadmap-items">
                {phase.items.map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </div>

      {/* Team */}
      <div className="about-team">
        <h3 style={{ fontFamily: "var(--pixel)", fontSize: 11, color: "var(--naka-blue)", letterSpacing: "0.06em", marginBottom: 24 }}>
          TEAM
        </h3>
        <div className="team-grid">
          {TEAM.map((member) => (
            <div key={member.name} className="team-card">
              <div className="team-avatar">{member.name[0]}</div>
              <div>
                <div style={{ fontFamily: "var(--display)", fontSize: 14, fontWeight: 600, color: "var(--text)" }}>{member.name}</div>
                <div style={{ fontFamily: "var(--pixel)", fontSize: 7, color: "var(--gold)", letterSpacing: "0.04em", marginTop: 2 }}>{member.role}</div>
                <div style={{ fontFamily: "var(--display)", fontSize: 12, color: "var(--text-dim)", marginTop: 6 }}>{member.desc}</div>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Contract Info */}
      <div className="about-meta-grid">
        {[
          ["Contract", "0xd774...6c367"],
          ["Standard", "ERC-721"],
          ["Chain", "Ethereum"],
          ["Creator", "HiFo Labs"],
          ["Supply", "20,000"],
          ["Compiler", "Solidity 0.8.17"],
        ].map(([k, v]) => (
          <div key={k} style={{ background: "#0c0c0e", padding: "20px 22px" }}>
            <div style={{ fontFamily: "var(--mono)", fontSize: 9, color: "var(--text-muted)", letterSpacing: "0.1em", marginBottom: 6 }}>
              {k.toUpperCase()}
            </div>
            <div style={{ fontFamily: "var(--display)", fontSize: 14, color: "var(--text-dim)", fontWeight: 500 }}>{v}</div>
          </div>
        ))}
      </div>

      {/* Links */}
      <div className="about-links">
        {[
          ["nakamigos.io", "https://nakamigos.io"],
          ["@Nakamigos", "https://x.com/Nakamigos"],
          ["HiFo Labs", "https://www.hifolabs.com"],
          ["OpenSea", "https://opensea.io/collection/nakamigos/"],
          ["Blur", "https://blur.io/eth/collection/nakamigos"],
          ["Etherscan", "https://etherscan.io/address/0xd774557b647330c91bf44cfeab205095f7e6c367"],
        ].map(([l, u]) => (
          <a key={l} href={u} target="_blank" rel="noopener noreferrer" className="about-link">
            {l} {"\u2197"}
          </a>
        ))}
      </div>

      {/* Keyboard shortcuts help */}
      <div className="about-shortcuts">
        <h3 style={{ fontFamily: "var(--pixel)", fontSize: 11, color: "var(--naka-blue)", letterSpacing: "0.06em", marginBottom: 16 }}>
          KEYBOARD SHORTCUTS
        </h3>
        <div className="shortcuts-grid">
          {[
            ["1-7", "Switch tabs"],
            ["Esc", "Close modal"],
            ["S", "Focus search"],
            ["/", "Focus search"],
            ["G", "Go to Gallery"],
            ["F", "Go to Floor"],
            ["T", "Go to Traits"],
          ].map(([key, desc]) => (
            <div key={key} className="shortcut-item">
              <kbd className="shortcut-key">{key}</kbd>
              <span className="shortcut-desc">{desc}</span>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
