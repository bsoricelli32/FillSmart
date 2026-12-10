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
 * Smooth list changes: items that stay glide to their new spot, new items rise in with a short stagger.
 * Give each child a data-key. Positions are measured inside the list, so scrolling never triggers motion.
 */
export function useFlip<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  const pos = useRef(new Map<string, number>());
  const first = useRef(true);
  useLayoutEffect(() => {
    const el = ref.current; if (!el) return;
    const kids = Array.from(el.children) as HTMLElement[];
    const next = new Map<string, number>();
    let fresh = 0;
    kids.forEach((k) => {
      const key = k.dataset.key; if (!key) return;
      const top = k.offsetTop; next.set(key, top);
      if (reduced()) return;
      const prev = pos.current.get(key);
      if (prev != null) {
        const dy = prev - top;
        if (Math.abs(dy) > 1) k.animate([{ transform: `translateY(${dy}px)` }, { transform: "none" }], { duration: 460, easing: EASE_OUT });
      } else {
        k.animate([{ opacity: 0, transform: "translateY(14px) scale(.98)" }, { opacity: 1, transform: "none" }],
          { duration: 420, delay: Math.min(fresh++, 8) * (first.current ? 45 : 30), easing: EASE_OUT, fill: "backwards" });
      }
    });
    if (kids.length) first.current = false;
    pos.current = next;
  });
  return ref;
}

/** False on the first frame, true right after: lets bars and fills grow from zero on mount. */
export function useMounted() {
  const [on, setOn] = useState(false);
  useEffect(() => { const r = requestAnimationFrame(() => requestAnimationFrame(() => setOn(true))); return () => cancelAnimationFrame(r); }, []);
  return on;
}
