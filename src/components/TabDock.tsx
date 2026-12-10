import { NavLink } from "react-router-dom";
import { Clay, type ClayName } from "./Clay";
import { RollingDigits, useTweened } from "./Motion";
import { CarProfile, ChartLineUp, GasPump, Wallet } from "@phosphor-icons/react";

const LEFT: { to: string; label: string; Icon: typeof GasPump; clay: ClayName; end?: boolean }[] = [
  { to: "/", label: "Prices", Icon: GasPump, clay: "gaspump", end: true },
  { to: "/outlook", label: "Outlook", Icon: ChartLineUp, clay: "chart" },
];
const RIGHT: typeof LEFT = [
  { to: "/spend", label: "Spend", Icon: Wallet, clay: "wallet" },
  { to: "/garage", label: "Garage", Icon: CarProfile, clay: "car" },
];

function Tab({ to, label, Icon, clay, end }: { to: string; label: string; Icon: typeof GasPump; clay: ClayName; end?: boolean }) {
  return (
    <NavLink to={to} end={end} className={({ isActive }) => "tab" + (isActive ? " on" : "")}>
      {({ isActive }) => (
        <>
          {isActive ? <Clay name={clay} size={26} /> : <Icon size={24} aria-hidden />}
          <span>{label}</span>
        </>
      )}
    </NavLink>
  );
}

/** Bottom bar. Scan sits in the middle, raised, because logging a fill-up is the main action. */
export function TabDock() {
  return (
    <nav className="tabdock glass" aria-label="Main">
      {LEFT.map((t) => <Tab key={t.to} {...t} />)}
      <NavLink to="/scan" className="fab" aria-label="Scan a fill-up"><Clay name="camera" size={34} tone="white" /></NavLink>
      {RIGHT.map((t) => <Tab key={t.to} {...t} />)}
    </nav>
  );
}

export function Bar({ left, title, right }: { left?: React.ReactNode; title: string; right?: React.ReactNode }) {
  return (
    <header className="bar">
      {left ?? <span style={{ width: 48 }} />}
      <h1 className="eyebrow">{title}</h1>
      {right ?? <span style={{ width: 48 }} />}
    </header>
  );
}

export function Section({ id, title, hint, right, children }: { id: string; title: string; hint?: string; right?: React.ReactNode; children?: React.ReactNode }) {
  return (
    <section aria-labelledby={id} style={{ display: "flex", flexDirection: "column", gap: 12 }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 12 }}>
        <div>
          <h2 id={id} className="h2">{title}</h2>
          {hint && <p className="hint">{hint}</p>}
        </div>
        {right}
      </div>
      {children}
    </section>
  );
}

export function PumpPrice({ price, size = 18, roll = false }: { price: number; size?: number; roll?: boolean }) {
  const tweened = useTweened(price, 480).toFixed(3);
  const s = roll ? price.toFixed(3) : tweened;
  const sup = Math.round(size * 0.45);
  return (
    <span className="tnum" style={{ fontSize: size, fontWeight: 800, display: "inline-flex", alignItems: "flex-start", lineHeight: 1 }}>
      {roll ? <><RollingDigits text={"$" + s.slice(0, -1)} size={size} /><span style={{ display: "flex", marginTop: 3 }}><RollingDigits text={s.slice(-1)} size={sup} /></span></>
        : <>${s.slice(0, -1)}<sup style={{ fontSize: sup, lineHeight: 1, marginTop: 2 }}>{s.slice(-1)}</sup></>}
    </span>
  );
}
