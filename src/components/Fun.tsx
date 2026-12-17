import React, { useEffect, useState } from "react";

/* ---------- Per-browser visit counter (honest: counts *your* visits) ---------- */
export function VisitCounter() {
  const [visits, setVisits] = useState<number | null>(null);
  useEffect(() => {
    try {
      let n = Number(localStorage.getItem("visits") || 0);
      if (!sessionStorage.getItem("visit-counted")) {
        n += 1;
        localStorage.setItem("visits", String(n));
        sessionStorage.setItem("visit-counted", "1");
      }
      setVisits(n);
    } catch {
      setVisits(null);
    }
  }, []);
  if (visits === null) return null;
  const digits = String(Math.min(visits, 999999)).padStart(6, "0").split("");
  return (
    <p className="visit-counter">
      You've stopped by{" "}
      <span className="odometer" aria-label={String(visits)}>
        {digits.map((d, i) => <span key={i} aria-hidden="true">{d}</span>)}
      </span>{" "}
      {visits === 1 ? "time" : "times"}.
    </p>
  );
}

/* ---------- Easter egg: Konami code toggles a plasma-particle cursor trail ---------- */
const KONAMI = ["ArrowUp", "ArrowUp", "ArrowDown", "ArrowDown", "ArrowLeft", "ArrowRight", "ArrowLeft", "ArrowRight", "b", "a"];
const COLORS = ["#b44cf0", "#8f6bff", "#5f8dff", "#3fb8f5", "#35d6e0"];

export function ParticleMode() {
  const [on, setOn] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  useEffect(() => {
    // eslint-disable-next-line no-console
    console.log("%c↑ ↑ ↓ ↓ ← → ← → B A", "color:#9b6fd0;font:bold 14px Verdana");
    let pos = 0;
    const onKey = (e: KeyboardEvent) => {
      const key = e.key.length === 1 ? e.key.toLowerCase() : e.key;
      pos = key === KONAMI[pos] ? pos + 1 : key === KONAMI[0] ? 1 : 0;
      if (pos === KONAMI.length) {
        pos = 0;
        const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
        if (reduced) { setToast("particle mode skipped (reduced motion)"); return; }
        setOn(prev => {
          setToast(prev ? "particle mode OFF" : "*** particle mode ON ***");
          return !prev;
        });
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 2200);
    return () => clearTimeout(t);
  }, [toast]);

  useEffect(() => {
    if (!on) return;
    let last = 0;
    const spawn = (e: PointerEvent) => {
      const now = performance.now();
      if (now - last < 16) return;
      last = now;
      for (let i = 0; i < 2; i++) {
        const p = document.createElement("span");
        p.className = "particle";
        p.style.left = `${e.clientX}px`;
        p.style.top = `${e.clientY}px`;
        const c = COLORS[Math.floor(Math.random() * COLORS.length)];
        p.style.background = c;
        p.style.color = c;
        p.style.setProperty("--dx", `${(Math.random() - 0.5) * 60}px`);
        p.style.setProperty("--dy", `${(Math.random() - 0.5) * 60 + 20}px`);
        p.addEventListener("animationend", () => p.remove());
        document.body.appendChild(p);
      }
    };
    window.addEventListener("pointermove", spawn);
    return () => window.removeEventListener("pointermove", spawn);
  }, [on]);

  return toast ? <div className="fun-toast" role="status">{toast}</div> : null;
}
