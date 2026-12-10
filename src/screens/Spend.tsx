import { useMemo, useState } from "react";
import { Minus, Plus } from "@phosphor-icons/react";
import { Clay } from "../components/Clay";
import { Tween, useMounted } from "../components/Motion";
import { useStore } from "../lib/store";
import { daysInMonth, startOfMonth, startOfWeek } from "../lib/util";
import { TabDock } from "../components/TabDock";

const DAY = 86400000;

export default function Spend() {
  const { fillups, prefs, setPrefs } = useStore();
  const [period, setPeriod] = useState<"week" | "month">("month");
  const month = period === "month";
  const now = new Date();

  const { spent, gallons, count, bars, compare } = useMemo(() => {
    const from = month ? startOfMonth(now) : startOfWeek(now);
    const inRange = fillups.filter((f) => new Date(f.filled_at) >= from);
    const spent = inRange.reduce((a, f) => a + f.total, 0);
    const gallons = inRange.reduce((a, f) => a + f.gallons, 0);

    let bars: { x: string; v: number }[];
    if (month) {
      const weeks = Math.ceil((daysInMonth(now) + ((from.getDay() + 6) % 7)) / 7);
      bars = Array.from({ length: weeks }, (_, i) => ({ x: `Wk ${i + 1}`, v: 0 }));
      for (const f of inRange) {
        const d = new Date(f.filled_at);
        const idx = Math.floor((d.getDate() - 1 + ((from.getDay() + 6) % 7)) / 7);
        if (bars[idx]) bars[idx].v += f.total;
      }
    } else {
      bars = ["M", "T", "W", "T", "F", "S", "S"].map((x) => ({ x, v: 0 }));
      for (const f of inRange) {
        const idx = Math.floor((new Date(f.filled_at).getTime() - from.getTime()) / DAY);
        if (bars[idx]) bars[idx].v += f.total;
      }
    }

    // Compare with the same stretch of the previous period.
    const prevFrom = month ? new Date(from.getFullYear(), from.getMonth() - 1, 1) : new Date(from.getTime() - 7 * DAY);
    const elapsed = now.getTime() - from.getTime();
    const prev = fillups.filter((f) => { const t = new Date(f.filled_at).getTime(); return t >= prevFrom.getTime() && t < prevFrom.getTime() + elapsed; })
      .reduce((a, f) => a + f.total, 0);
    let compare = "";
    if (prev > 0) {
      const pct = Math.round(((spent - prev) / prev) * 100);
      compare = pct === 0 ? `Same as last ${period}` : `${Math.abs(pct)}% ${pct < 0 ? "less" : "more"} than last ${period}`;
    }
    return { spent, gallons, count: inRange.length, bars, compare };
  }, [fillups, month, period]);

  // Separate limits: weekly and monthly are set independently.
  const budgetKey = month ? "monthly_budget" : "weekly_budget";
  const budget = prefs[budgetKey];
  const cap = budget;
  const stepBy = month ? 10 : 5;
  const left = cap - spent;
  const frac = cap > 0 ? Math.min(spent / cap, 1) : 0;
  const max = Math.max(...bars.map((b) => b.v), 1);
  const latestIdx = bars.reduce((last, b, i) => (b.v > 0 ? i : last), -1);
  const recent = fillups.slice(0, 4);

  const over = left < 0;
  const ready = useMounted();
  const pct = Math.round(frac * 100);

  return (
    <div className="screen">
      <header className="hdr">
        <span className="ring" style={{ width: 300, height: 300, right: -150, top: -110 }} />
        <span className="ring" style={{ width: 180, height: 180, left: -110, bottom: -90, borderWidth: 18 }} />
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", height: 56 }}>
          <h1 style={{ fontSize: 22, fontWeight: 800 }}>Spend</h1>
          <div className="chips" role="group" aria-label="Report period" style={{ background: "rgba(255,255,255,.16)", padding: 4, borderRadius: 22 }}>
            <button className="chip" style={!month ? { background: "#fff", color: "var(--accent-ink)" } : { background: "transparent", color: "#fff", boxShadow: "none" }} aria-pressed={!month} onClick={() => setPeriod("week")}>Week</button>
            <button className="chip" style={month ? { background: "#fff", color: "var(--accent-ink)" } : { background: "transparent", color: "#fff", boxShadow: "none" }} aria-pressed={month} onClick={() => setPeriod("month")}>Month</button>
          </div>
        </div>
        <div className="gcard" style={{ marginTop: 14, display: "flex", flexDirection: "column", gap: 12 }} aria-label={`Spent $${spent.toFixed(2)} of $${cap} budget`}>
          <span style={{ fontSize: 14, fontWeight: 600, opacity: .88 }}>{now.toLocaleString("en-US", { month: "long" })}{month ? "" : ", this week"} · {count} fill-up{count === 1 ? "" : "s"} · {gallons.toFixed(1)} gal</span>
          <span className="tnum" style={{ fontSize: 40, fontWeight: 800, letterSpacing: "-.02em", lineHeight: 1 }}><Tween value={ready ? spent : 0} ms={900} format={(v) => `$${v.toFixed(2)}`} /></span>
          <div style={{ height: 12, borderRadius: 6, background: "rgba(255,255,255,.22)", boxShadow: "inset 0 2px 4px rgba(20,10,80,.25)", overflow: "hidden" }}>
            <div style={{ width: `${ready ? pct : 0}%`, transition: "width 1s cubic-bezier(.2,.8,.2,1), background .3s", height: "100%", borderRadius: 6, background: over ? "linear-gradient(90deg,#FF9AA8,#FF6B7D)" : "linear-gradient(90deg,#7FF0C0,#2FCB8E)", boxShadow: "inset 0 1.5px 0 rgba(255,255,255,.5)" }} />
          </div>
          <div className="tnum" style={{ display: "flex", justifyContent: "space-between", fontSize: 14, fontWeight: 700 }}>
            <span>{pct}% of ${cap}</span>
            <span><Tween value={Math.abs(left)} format={(v) => `$${v.toFixed(2)} ${over ? "over" : "left"}`} /></span>
          </div>
        </div>
      </header>

      <main className="main" style={{ paddingTop: 22 }}>
        <div className="card" style={{ justifyContent: "space-between" }}>
          <span style={{ width: 46, display: "flex", justifyContent: "center" }}><Clay name="moneybag" size={40} /></span>
          <div style={{ flex: 1 }}>
            <p style={{ fontWeight: 800, lineHeight: 1.2 }}>{month ? "Monthly" : "Weekly"}<br />budget</p>
          </div>
          <button className="nb xs" aria-label={`Lower budget by $${stepBy}`} onClick={() => setPrefs({ [budgetKey]: Math.max(0, budget - stepBy) })}><Minus size={18} /></button>
          <output className="tnum" style={{ fontSize: 20, fontWeight: 800, minWidth: 52, textAlign: "center" }}><Tween value={budget} ms={300} format={(v) => `$${Math.round(v)}`} /></output>
          <button className="nb xs" aria-label={`Raise budget by $${stepBy}`} onClick={() => setPrefs({ [budgetKey]: budget + stepBy })}><Plus size={18} /></button>
        </div>

        <section aria-labelledby="ct" className="raised" style={{ borderRadius: 28, padding: 18, display: "flex", flexDirection: "column", gap: 14 }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", gap: 8 }}>
            <h2 id="ct" className="h2">{month ? "By week" : "By day"}</h2>
            {compare && <span className="tag" style={{ background: compare.includes("less") ? "var(--good-soft)" : compare.includes("more") ? "var(--bad-soft)" : "var(--accent-soft)", color: compare.includes("less") ? "var(--good-ink)" : compare.includes("more") ? "var(--bad-ink)" : "var(--accent-ink)" }}>{compare}</span>}
          </div>
          <div style={{ display: "flex", alignItems: "flex-end", justifyContent: "space-around", height: 140 }}>
            {bars.map((b, i) => (
              <div key={i} style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 8 }} title={`$${b.v.toFixed(2)}`}>
                {b.v > 0 && i === latestIdx && <span className="tnum" style={{ fontSize: 11, fontWeight: 800, color: "var(--accent-ink)" }}>${Math.round(b.v)}</span>}
                <div style={{ width: 16, height: ready && b.v > 0 ? Math.max(12, Math.round((b.v / max) * 100)) : 12, transition: `height .8s cubic-bezier(.3,1.35,.5,1) ${i * 0.06}s`, borderRadius: 8, background: b.v <= 0 ? "var(--lo)" : i === latestIdx ? "linear-gradient(180deg,#9180FF,#6A57F5)" : "linear-gradient(180deg,#DCD6FF,#B4A8FF)", boxShadow: b.v > 0 ? "0 8px 12px -6px rgba(106,87,245,.5),inset 0 2px 0 rgba(255,255,255,.45)" : "none" }} />
                <span style={{ fontSize: 12, fontWeight: 700, color: "var(--ink-2)" }}>{b.x}</span>
              </div>
            ))}
          </div>
        </section>

        {recent.length > 0 && (
          <section aria-labelledby="rc" style={{ display: "flex", flexDirection: "column", gap: 10 }}>
            <h2 id="rc" className="h2">Recent fill-ups</h2>
            <ul style={{ display: "flex", flexDirection: "column", gap: 10 }}>
              {recent.map((f) => (
                <li key={f.id} className="card">
                  <span style={{ width: 46, display: "flex", justifyContent: "center" }}><Clay name="gaspump" size={34} /></span>
                  <span style={{ display: "flex", flexDirection: "column", flex: 1, minWidth: 0 }}>
                    <span style={{ fontWeight: 800, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{f.station_name ?? "Fill-up"}</span>
                    <span style={{ fontSize: 13, color: "var(--ink-2)" }}>{new Date(f.filled_at).toLocaleDateString("en-US", { month: "short", day: "numeric" })} · {f.gallons.toFixed(1)} gal · ${f.price_per_gal.toFixed(3)}</span>
                  </span>
                  <span className="tnum" style={{ fontWeight: 800, fontSize: 17 }}>${f.total.toFixed(2)}</span>
                </li>
              ))}
            </ul>
          </section>
        )}
      </main>
      <TabDock />
    </div>
  );
}
