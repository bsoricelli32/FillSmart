import { useEffect, useLayoutEffect, useRef, useState } from "react";

// Shared motion: one easing family so everything moves the same way.
export const EASE_OUT = "cubic-bezier(.2,.8,.2,1)";
const reduced = () => typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/** A number that glides to its new value instead of jumping. */
export function useTweened(value: number, ms = 520): number {
  const [shown, setShown] = useState(value);
  const from = useRef(value);
  useEffect(() => {
    if (reduced() || from.current === value) { from.current = value; setShown(value); return; }
    const a = from.current, b = value, t0 = performance.now();
    let raf = 0;
    const step = (t: number) => {
      const k = Math.min(1, (t - t0) / ms), e = 1 - Math.pow(1 - k, 3);
      const v = a + (b - a) * e; from.current = v; setShown(v);
      if (k < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [value, ms]);
  return shown;
}

/** Text for a tweened number, formatted by the caller. */
export function Tween({ value, format, ms }: { value: number; format: (v: number) => string; ms?: number }) {
  return <>{format(useTweened(value, ms))}</>;
}

/**
 * Smooth list changes. Items that stay glide to their new spot. New items fade and grow in place
 * (never slide). Pair with usePresence so removed items fade and collapse instead of vanishing.
 * Give each child a data-key. Positions are measured inside the list, so scrolling never triggers motion.
 */
export function useFlip<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  const pos = useRef(new Map<string, number>());
  useLayoutEffect(() => {
    const el = ref.current; if (!el) return;
    const kids = Array.from(el.children) as HTMLElement[];
    const next = new Map<string, number>();
    const firstFill = pos.current.size === 0;
    kids.forEach((k, i) => {
      const key = k.dataset.key; if (!key) return;
      const top = k.offsetTop; next.set(key, top);
      if (reduced()) return;
      if (k.dataset.leaving === "1") {
        if (!k.dataset.anim) {
          k.dataset.anim = "1";
          const h = k.offsetHeight;
          k.style.overflow = "hidden";
          k.animate([{ height: `${h}px`, opacity: 1, transform: "scale(1)", marginBottom: "0px" }, { height: "0px", opacity: 0, transform: "scale(.96)", marginBottom: "-10px" }],
            { duration: 420, easing: "cubic-bezier(.4,0,.2,1)", fill: "forwards" });
        }
        return;
      }
      const prev = pos.current.get(key);
      if (prev != null) {
        const dy = prev - top;
        if (Math.abs(dy) > 1) k.animate([{ transform: `translateY(${dy}px)` }, { transform: "none" }], { duration: 520, easing: EASE_OUT });
      } else {
        // Fades in where it lands. On the first fill (after the skeletons) a gentle cascade.
        k.animate([{ opacity: 0, transform: "scale(.97)" }, { opacity: 1, transform: "none" }],
          { duration: 380, delay: firstFill ? Math.min(i, 8) * 40 : 0, easing: EASE_OUT, fill: "backwards" });
      }
    });
    pos.current = next;
  });
  return ref;
}

/** Keeps removed items rendered (marked leaving) long enough to animate out, at their old position. */
export function usePresence<T>(items: T[], getKey: (t: T) => string, ms = 440): { key: string; item: T; leaving: boolean }[] {
  const last = useRef<{ key: string; item: T }[]>([]);
  const leaving = useRef(new Map<string, { item: T; at: number; idx: number }>());
  const [, force] = useState(0);
  const keys = new Set(items.map(getKey));
  // Anything that was shown and is now gone starts leaving
  last.current.forEach((p, idx) => { if (!keys.has(p.key) && !leaving.current.has(p.key)) leaving.current.set(p.key, { item: p.item, at: Date.now(), idx }); });
  for (const k of [...leaving.current.keys()]) if (keys.has(k)) leaving.current.delete(k);
  const out = items.map((item) => ({ key: getKey(item), item, leaving: false }));
  [...leaving.current.entries()].sort((a, b) => a[1].idx - b[1].idx).forEach(([key, v]) => out.splice(Math.min(v.idx, out.length), 0, { key, item: v.item, leaving: true }));
  last.current = items.map((item) => ({ key: getKey(item), item }));
  useEffect(() => {
    if (!leaving.current.size) return;
    const t = window.setTimeout(() => { const now = Date.now(); for (const [k, v] of leaving.current) if (now - v.at >= ms - 20) leaving.current.delete(k); force((n) => n + 1); }, ms);
    return () => window.clearTimeout(t);
  });
  return out;
}

/** Odometer digits: each digit rolls to its new value instead of swapping. */
export function RollingDigits({ text, size }: { text: string; size: number }) {
  return (
    <span style={{ display: "inline-flex", lineHeight: 1, height: "1em", fontSize: size, overflow: "hidden", verticalAlign: "bottom" }}>
      {text.split("").map((ch, i) => /\d/.test(ch) ? (
        <span key={i} style={{ display: "inline-block", height: "1em", overflow: "hidden" }}>
          <span style={{ display: "flex", flexDirection: "column", transform: `translateY(${-Number(ch)}em)`, transition: "transform .7s cubic-bezier(.3,1.25,.5,1)" }}>
            {"0123456789".split("").map((d) => <span key={d} style={{ height: "1em", lineHeight: 1 }}>{d}</span>)}
          </span>
        </span>
      ) : <span key={i}>{ch}</span>)}
    </span>
  );
}

/** False on the first frame, true right after: lets bars and fills grow from zero on mount. */
export function useMounted() {
  const [on, setOn] = useState(false);
  useEffect(() => { const r = requestAnimationFrame(() => requestAnimationFrame(() => setOn(true))); return () => cancelAnimationFrame(r); }, []);
  return on;
}
