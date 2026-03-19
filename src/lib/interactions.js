import { useState, useEffect, useCallback } from "react";

// ---------------------------------------------------------------------------
// Haptic feedback (mobile devices that support the Vibration API)
// ---------------------------------------------------------------------------
export function haptic(style = "light") {
  if (typeof navigator === "undefined" || !navigator.vibrate) return;
  const patterns = {
    light: 10,
    medium: 20,
    heavy: 30,
  };
  navigator.vibrate(patterns[style] ?? patterns.light);
}

// ---------------------------------------------------------------------------
// Confetti burst – renders a short particle animation on a temporary canvas
// ---------------------------------------------------------------------------
export function confettiBurst(x, y) {
  const canvas = document.createElement("canvas");
  canvas.width = window.innerWidth;
  canvas.height = window.innerHeight;
  Object.assign(canvas.style, {
    position: "fixed",
    top: "0",
    left: "0",
    width: "100vw",
    height: "100vh",
    pointerEvents: "none",
    zIndex: "9999",
  });
  document.body.appendChild(canvas);

  const ctx = canvas.getContext("2d");
  const colors = ["#FFD700", "#FFC107", "#FF9800", "#2196F3", "#1E88E5", "#0D47A1"];
  const particleCount = 40 + Math.floor(Math.random() * 21); // 40-60
  const gravity = 0.15;

  const particles = Array.from({ length: particleCount }, () => {
    const angle = Math.random() * Math.PI * 2;
    const speed = 3 + Math.random() * 5;
    return {
      x,
      y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      size: 3 + Math.random() * 4,
      color: colors[Math.floor(Math.random() * colors.length)],
      alpha: 1,
      decay: 0.012 + Math.random() * 0.01,
    };
  });

  let animId;
  function frame() {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    let alive = false;
    for (const p of particles) {
      if (p.alpha <= 0) continue;
      alive = true;
      p.vy += gravity;
      p.x += p.vx;
      p.y += p.vy;
      p.alpha -= p.decay;
      ctx.globalAlpha = Math.max(p.alpha, 0);
      ctx.fillStyle = p.color;
      ctx.fillRect(p.x, p.y, p.size, p.size);
    }
    if (alive) {
      animId = requestAnimationFrame(frame);
    }
  }
  animId = requestAnimationFrame(frame);

  setTimeout(() => {
    cancelAnimationFrame(animId);
    canvas.remove();
  }, 1500);
}

// ---------------------------------------------------------------------------
// Spring presets for framer-motion
// ---------------------------------------------------------------------------
export const springs = {
  gentle: { type: "spring", stiffness: 120, damping: 14 },
  snappy: { type: "spring", stiffness: 300, damping: 20 },
  bouncy: { type: "spring", stiffness: 400, damping: 10 },
  slow: { type: "spring", stiffness: 80, damping: 20 },
};

// ---------------------------------------------------------------------------
// Stagger children animation config for framer-motion
// ---------------------------------------------------------------------------
export const staggerContainer = (staggerDelay = 0.05) => ({
  hidden: { opacity: 0 },
  show: {
    opacity: 1,
    transition: { staggerChildren: staggerDelay },
  },
});

export const staggerItem = {
  hidden: { opacity: 0, y: 16 },
  show: {
    opacity: 1,
    y: 0,
    transition: { type: "spring", stiffness: 200, damping: 18 },
  },
};

// ---------------------------------------------------------------------------
// Number ticker – counts from 0 to target over `duration` ms
// ---------------------------------------------------------------------------
export function useCountUp(target, duration = 1500) {
  const [value, setValue] = useState(0);

  useEffect(() => {
    if (target === 0) {
      setValue(0);
      return;
    }

    let start = null;
    let rafId;

    function step(timestamp) {
      if (!start) start = timestamp;
      const elapsed = timestamp - start;
      const progress = Math.min(elapsed / duration, 1);
      // ease-out cubic for a satisfying deceleration
      const eased = 1 - Math.pow(1 - progress, 3);
      setValue(Math.round(eased * target));

      if (progress < 1) {
        rafId = requestAnimationFrame(step);
      }
    }

    rafId = requestAnimationFrame(step);
    return () => cancelAnimationFrame(rafId);
  }, [target, duration]);

  return value;
}

// ---------------------------------------------------------------------------
// Magnetic hover – element subtly follows the cursor
// ---------------------------------------------------------------------------
export function useMagneticHover(ref, strength = 0.3) {
  const handleMove = useCallback(
    (e) => {
      const el = ref.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      const cx = rect.left + rect.width / 2;
      const cy = rect.top + rect.height / 2;
      const dx = (e.clientX - cx) * strength;
      const dy = (e.clientY - cy) * strength;
      el.style.transform = `translate(${dx}px, ${dy}px)`;
      el.style.transition = "transform 0.15s ease-out";
    },
    [ref, strength],
  );

  const handleLeave = useCallback(() => {
    const el = ref.current;
    if (!el) return;
    el.style.transform = "translate(0px, 0px)";
    el.style.transition = "transform 0.4s ease-out";
  }, [ref]);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.addEventListener("mousemove", handleMove);
    el.addEventListener("mouseleave", handleLeave);
    return () => {
      el.removeEventListener("mousemove", handleMove);
      el.removeEventListener("mouseleave", handleLeave);
    };
  }, [ref, handleMove, handleLeave]);
}
