export default function Toast({ toasts, onRemove }) {
  if (!toasts.length) return null;

  return (
    <div className="toast-container" aria-live="polite" role="status">
      {toasts.map((t) => (
        <div key={t.id} className={`toast toast-${t.type}`} style={{ display: "flex", alignItems: "center", gap: 8 }}>
          <span style={{ flex: 1 }}>{t.message}</span>
          {t.undoAction && (
            <button
              onClick={() => {
                t.undoAction();
                onRemove?.(t.id);
              }}
              style={{
                background: "none",
                border: "1px solid rgba(255,255,255,0.2)",
                color: "inherit",
                fontFamily: "var(--mono)",
                fontSize: 10,
                fontWeight: 700,
                padding: "2px 8px",
                borderRadius: 4,
                cursor: "pointer",
                letterSpacing: "0.04em",
                flexShrink: 0,
              }}
            >
              UNDO
            </button>
          )}
          {onRemove && (
            <button
              onClick={() => onRemove(t.id)}
              style={{
                background: "none",
                border: "none",
                color: "rgba(255,255,255,0.4)",
                cursor: "pointer",
                fontSize: 14,
                lineHeight: 1,
                padding: "0 2px",
                flexShrink: 0,
              }}
              aria-label="Dismiss"
            >
              &times;
            </button>
          )}
        </div>
      ))}
    </div>
  );
}
