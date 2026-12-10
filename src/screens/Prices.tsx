import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowsClockwise, MagnifyingGlass, MapPin, MapTrifold, NavigationArrow } from "@phosphor-icons/react";
import { useStore, priceFor } from "../lib/store";
import { callFn, Grade, GRADES, gradeName, Station } from "../lib/supabase";
import { timeAgo } from "../lib/util";
import { PumpPrice, Section, TabDock } from "../components/TabDock";
import { Clay } from "../components/Clay";
import { Tween, useFlip, usePresence } from "../components/Motion";
import { PlaceSheet } from "../components/PlaceSheet";
import { activeVehicle, effectiveMpg, trueFillCost, usualFill } from "../lib/vehicle";
import { gradeAbove, gradeLabel, octaneAdvice } from "../lib/octane";

export default function Prices() {
  const { prefs, setPrefs, stations, stationsLoading, stationsError, googleConfigured, reloadStations, loc, setSearched, vehicles, fillups } = useStore();
  const grade = prefs.preferred_grade;
  const [q, setQ] = useState("");
  const [sortBy, setSortBy] = useState<"price" | "distance">("price");
  const [picking, setPicking] = useState(false);

  // Search stations anywhere by name (not limited to nearby), after a short pause in typing.
  const [found, setFound] = useState<Station[]>([]);
  const [finding, setFinding] = useState(false);
  const [findErr, setFindErr] = useState(false);
  const term = q.trim();
  useEffect(() => {
    if (term.length < 3) { setFound([]); setFindErr(false); return; }
    let live = true;
    const t = window.setTimeout(async () => {
      setFinding(true);
      const res = await callFn<{ stations: Station[] }>("search-places", { mode: "stations", q: term, lat: loc.lat, lng: loc.lng });
      if (!live) return;
      setFinding(false);
      if (res.error) { setFindErr(true); setFound([]); return; }
      setFindErr(false);
      setFound(res.data!.stations);
      setSearched(res.data!.stations);
    }, 700);
    return () => { live = false; window.clearTimeout(t); };
  }, [term, loc.lat, loc.lng, setSearched]);

  // With your car known, "cheapest" means the lowest total for your usual fill plus the drive there and back.
  const car = activeVehicle(vehicles, prefs);
  const mpg = effectiveMpg(fillups, car);
  const fill = usualFill(fillups, car);
  const total = (s: Station) => { const p = priceFor(s, grade); return p != null && mpg && fill ? trueFillCost(s.distance_mi, p, fill.gal, mpg.mpg) : null; };

  const list = useMemo(() => {
    const f = stations.filter((s) => !q || s.name.toLowerCase().includes(q.toLowerCase()) || (s.address ?? "").toLowerCase().includes(q.toLowerCase()));
    return [...f].sort((a, b) => {
      if (sortBy === "distance") return a.distance_mi - b.distance_mi;
      const ta = total(a), tb = total(b);
      if (ta != null && tb != null) return ta - tb;
      const pa = priceFor(a, grade), pb = priceFor(b, grade);
      if (pa == null && pb == null) return a.distance_mi - b.distance_mi;
      if (pa == null) return 1;
      if (pb == null) return -1;
      return pa - pb || a.distance_mi - b.distance_mi;
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stations, q, sortBy, grade, mpg?.mpg, fill?.gal]);
  const bestTotal = sortBy === "price" && list.length && total(list[0]) != null ? list[0] : null;

  const cheapest = useMemo(() => {
    const priced = stations.filter((s) => priceFor(s, grade) != null);
    return priced.sort((a, b) => priceFor(a, grade)! - priceFor(b, grade)!)[0];
  }, [stations, grade]);

  // Local spread for the dials: lowest, average, highest within the search distance.
  const spread = useMemo(() => {
    const priced = stations.filter((s) => priceFor(s, grade) != null).sort((a, b) => priceFor(a, grade)! - priceFor(b, grade)!);
    if (!priced.length) return null;
    const avg = priced.reduce((a, s) => a + priceFor(s, grade)!, 0) / priced.length;
    return { low: priced[0], high: priced[priced.length - 1], avg, n: priced.length };
  }, [stations, grade]);

  const mapsUrl = `https://www.google.com/maps/search/gas+stations/@${loc.lat},${loc.lng},13z`;

  const best = bestTotal ?? (sortBy === "price" ? cheapest : null) ?? cheapest;
  const bestP = best ? priceFor(best, grade) : null;
  const bestTot = best ? total(best) : null;
  const span = spread && spread.high !== spread.low ? priceFor(spread.high, grade)! - priceFor(spread.low, grade)! : 0;
  const pos = (p: number) => (span ? Math.min(100, Math.max(0, ((p - priceFor(spread!.low, grade)!) / span) * 100)) : 50);
  const lowP = spread ? priceFor(spread.low, grade)! : null, highP = spread ? priceFor(spread.high, grade)! : null;
  const tone = (p: number | null) => (p == null || !spread || span === 0 ? "" : p === lowP ? "var(--good-ink)" : p === highP ? "var(--bad-ink)" : "");
  const need = car ? octaneAdvice(car) : null;
  const nudge = car && need?.need && !need.question && gradeAbove(grade, need.need) ? `Your ${car.name} only needs ${gradeLabel(need.need)}.` : null;

  const listRef = useFlip<HTMLOListElement>();
  const shown = usePresence(list, (s) => s.place_id);
  // Keep the skeletons a moment after loading so they fade out under the real cards instead of vanishing
  const [skelFade, setSkelFade] = useState(false);
  useEffect(() => { if (stationsLoading) { setSkelFade(true); return; } const t = setTimeout(() => setSkelFade(false), 400); return () => clearTimeout(t); }, [stationsLoading]);
  const money = (v: number) => `$${v.toFixed(2)}`;

  return (
    <div className="screen">
      <header className="hdr">
        <span className="ring" style={{ width: 300, height: 300, right: -150, top: -110 }} />
        <span className="ring" style={{ width: 180, height: 180, left: -110, bottom: -90, borderWidth: 18 }} />
        <div style={{ display: "flex", alignItems: "center", gap: 8, height: 56 }}>
          <button className="hchip" onClick={() => setPicking(true)} aria-label={`Location: ${loc.label}. Change location`}>
            <MapPin size={18} weight="fill" aria-hidden /><span>{loc.label}</span>
          </button>
          <span style={{ flex: 1 }} />
          <a className="hbtn" href={mapsUrl} target="_blank" rel="noreferrer" aria-label="Open map of stations"><MapTrifold size={22} /></a>
          <button className="hbtn" aria-label="Refresh prices" onClick={() => reloadStations(true)}>{stationsLoading ? <span className="spin" /> : <ArrowsClockwise size={20} />}</button>
        </div>

        <p style={{ marginTop: 10, fontSize: 15, fontWeight: 600, color: "rgba(255,255,255,.85)" }}>Best deal for {gradeName(grade)} near {loc.manual ? loc.label : "you"}</p>
        {best && bestP != null ? (
          <Link to={`/station/${encodeURIComponent(best.place_id)}`} className="gcard" style={{ marginTop: 12, display: "flex", flexDirection: "column", gap: 14, color: "#fff" }}>
            <div style={{ display: "flex", alignItems: "flex-start", gap: 12 }}>
              <div style={{ flex: 1, minWidth: 0 }}>
                <p key={best.place_id} className="swap" style={{ fontSize: 18, fontWeight: 800, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{best.name}</p>
                <p key={best.place_id + "m"} className="swap" style={{ fontSize: 13, opacity: .85 }}>{best.distance_mi} mi away · {timeAgo(best.prices[grade]!.updated_at)}</p>
              </div>
              <PumpPrice price={bestP} size={34} roll />
            </div>
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12 }}>
              <span style={{ fontSize: 14, fontWeight: 600, opacity: .92 }}>{bestTot != null ? <>Your fill here <strong className="tnum"><Tween value={bestTot} format={money} /></strong></> : `${spread?.n ?? 0} stations checked`}</span>
              <span className="gbtn"><NavigationArrow size={18} weight="fill" />Go</span>
            </div>
          </Link>
        ) : (
          <div className="gcard" style={{ marginTop: 12 }}><p style={{ fontWeight: 700 }}>{stationsLoading ? "Checking prices nearby" : "No prices here yet. Scan your next fill-up to add one."}</p></div>
        )}

        {spread && lowP != null && highP != null && (
          <div style={{ marginTop: 18 }} aria-label={`Prices nearby range from $${lowP.toFixed(3)} to $${highP.toFixed(3)}, average $${spread.avg.toFixed(3)}`}>
            <div className="range"><i style={{ left: `${pos(spread.avg)}%` }} /></div>
            <div className="tnum" style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", marginTop: 8, fontSize: 13, fontWeight: 700 }}>
              <span>Low <Tween value={lowP} format={(v) => `$${v.toFixed(3)}`} /></span>
              <span style={{ fontSize: 15, fontWeight: 800 }}>Avg <Tween value={spread.avg} format={money} /></span>
              <span>High <Tween value={highP} format={(v) => `$${v.toFixed(3)}`} /></span>
            </div>
          </div>
        )}
      </header>

      <main className="main" style={{ paddingTop: 22 }}>
        <section aria-label="Fuel grade" style={{ display: "flex", flexDirection: "column", gap: 8 }}>
          <div className="tiles" role="group" aria-label="Fuel grade">
            {GRADES.map((g) => (
              <button key={g.id} className={"tile" + (g.id === grade ? " on" : "")} aria-pressed={g.id === grade} onClick={() => setPrefs({ preferred_grade: g.id })}>
                <span className="n">{g.label}</span><span className="s">{g.name}</span>
              </button>
            ))}
          </div>
          {nudge && <p className="hint">{nudge} Tap it to see what you'd save.</p>}
        </section>

        <label className="searchbox">
          <MagnifyingGlass size={20} aria-hidden />
          <span className="sr-only">Search stations</span>
          <input type="search" placeholder="Search any station" value={q} onChange={(e) => setQ(e.target.value)} />
        </label>

        <section aria-labelledby="near" style={{ display: "flex", flexDirection: "column", gap: 12 }}>
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8 }}>
            <h2 id="near" className="h2">Nearby</h2>
            <div className="chips" role="group" aria-label="Sort">
              <button className={"chip" + (sortBy === "price" ? " on" : "")} aria-pressed={sortBy === "price"} onClick={() => setSortBy("price")}>Cheapest</button>
              <button className={"chip" + (sortBy === "distance" ? " on" : "")} aria-pressed={sortBy === "distance"} onClick={() => setSortBy("distance")}>Closest</button>
            </div>
          </div>
          <div className="chips" role="group" aria-label="Search distance">
            {([2, 5, 10, 20] as const).map((mi) => (
              <button key={mi} className={"chip" + (prefs.search_radius_mi === mi ? " on" : "")} aria-pressed={prefs.search_radius_mi === mi} onClick={() => setPrefs({ search_radius_mi: mi })}>{mi} mi</button>
            ))}
          </div>
          {car && mpg && fill && sortBy === "price" && <p className="hint">Ranked by your real cost: a {fill.gal.toFixed(1)} gal fill plus the gas to get there and back.</p>}
          {stationsError && <p className="err">{stationsError === "network" ? "Can't reach the server. Check your connection." : "Couldn't load prices. Try refresh."}</p>}
          {!googleConfigured && !stationsError && <p className="hint">Google prices aren't switched on yet. You'll see stations that people have scanned.</p>}
          {!stationsLoading && list.length === 0 && !stationsError && !term && <div className="raised-sm empty swap"><p>No stations found here yet. Scan your next fill-up to add the first price.</p></div>}
          {term && list.length === 0 && !stationsError && <p className="hint">No nearby stations match "{term}".</p>}
          <div style={{ position: "relative" }}>
          {(stationsLoading || skelFade) && <div className={"skelwrap" + (list.length ? " out" : "")} aria-label="Loading stations">{[0, 1, 2, 3].map((i) => <div key={i} className="skel" style={{ animationDelay: `${i * 0.12}s` }} />)}</div>}
          <ol ref={listRef} style={{ display: "flex", flexDirection: "column", gap: 10 }}>
            {shown.map(({ key, item: s, leaving }) => <li key={key} data-key={key} data-leaving={leaving ? "1" : undefined} aria-hidden={leaving || undefined}><StationRow s={s} grade={grade} total={total(s)} best={!!best && s.place_id === best.place_id} color={tone(priceFor(s, grade) ?? null)} /></li>)}
          </ol>
          </div>
        </section>

        {term.length >= 3 && (
          <Section id="any" title={`"${term}" everywhere`} hint="Stations anywhere with this name, closest first." right={finding ? <span className="spin" aria-label="Searching" /> : undefined}>
            {findErr && <p className="err">Search isn't working right now. Try again.</p>}
            {!finding && !findErr && found.length === 0 && <p className="hint">No stations found.</p>}
            <ol style={{ display: "flex", flexDirection: "column", gap: 10 }}>
              {found.map((s) => <li key={s.place_id}><StationRow s={s} grade={grade} total={total(s)} place /></li>)}
            </ol>
          </Section>
        )}
      </main>
      <TabDock />
      {picking && <PlaceSheet onClose={() => setPicking(false)} />}
    </div>
  );
}

function StationRow({ s, grade, total, best = false, place = false, color = "" }: { s: Station; grade: Grade; total?: number | null; best?: boolean; place?: boolean; color?: string }) {
  const p = s.prices[grade];
  // For search results, show the town so far-away matches are clear.
  const parts = (s.address ?? "").split(",").map((x) => x.trim()).filter((x) => x && x !== "USA");
  const town = place && parts.length >= 2 ? parts[parts.length - 2] : null;
  const where = [`${s.distance_mi} mi`, town].filter(Boolean).join(" · ");
  return (
    <Link to={`/station/${encodeURIComponent(s.place_id)}`} className="card">
      <span style={{ width: 46, height: 46, flex: "none", display: "flex", alignItems: "center", justifyContent: "center" }}><Clay name="gaspump" size={36} tone={best ? "green" : "violet"} /></span>
      <div style={{ flexGrow: 1, minWidth: 0, display: "flex", flexDirection: "column" }}>
        <span style={{ fontWeight: 800, fontSize: 16, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{s.name}</span>
        <span style={{ fontSize: 13, color: "var(--ink-2)", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{where}{p ? ` · ${timeAgo(p.updated_at)}` : " · no price yet"}{best ? " · best deal" : ""}</span>
      </div>
      {p ? (
        <div style={{ display: "flex", flexDirection: "column", alignItems: "flex-end", flex: "none", color: color || "var(--ink)" }}>
          <PumpPrice price={p.price} size={19} />
          {total != null && <span className="tnum" style={{ fontSize: 12, color: "var(--ink-2)" }}><Tween value={total} format={(v) => `$${v.toFixed(2)} fill`} /></span>}
        </div>
      ) : <span style={{ fontSize: 14, color: "var(--ink-2)" }}>--</span>}
    </Link>
  );
}

