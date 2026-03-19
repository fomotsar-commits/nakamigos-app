import React from "react";

export default class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error) {
    return { hasError: true, error };
  }

  componentDidCatch(error, errorInfo) {
    console.error("ErrorBoundary caught:", error, errorInfo);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div
          role="alert"
          style={{
            padding: "40px 24px",
            textAlign: "center",
            maxWidth: 600,
            margin: "40px auto",
          }}
        >
          <div
            style={{
              width: 64,
              height: 64,
              margin: "0 auto 20px",
              borderRadius: "50%",
              background: "rgba(248,113,113,0.1)",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              fontSize: 28,
            }}
          >
            &#9888;
          </div>
          <h2
            style={{
              fontFamily: "var(--display, system-ui)",
              fontSize: 20,
              color: "var(--text, #eee)",
              marginBottom: 12,
              fontWeight: 700,
            }}
          >
            {this.props.title || "Something went wrong"}
          </h2>
          <p
            style={{
              fontFamily: "var(--mono, monospace)",
              fontSize: 13,
              color: "var(--text-dim)",
              lineHeight: 1.6,
              marginBottom: 20,
            }}
          >
            {this.state.error?.message || "An unexpected error occurred. Please try again."}
          </p>
          <button
            onClick={() => {
              this.setState({ hasError: false, error: null });
              if (this.props.onReset) this.props.onReset();
            }}
            style={{
              fontFamily: "var(--display, system-ui)",
              fontSize: 13,
              fontWeight: 700,
              color: "#000",
              background: "var(--gold, #d4a843)",
              border: "none",
              borderRadius: 8,
              padding: "10px 24px",
              cursor: "pointer",
              letterSpacing: "0.04em",
            }}
          >
            Try Again
          </button>
        </div>
      );
    }

    return this.props.children;
  }
}
