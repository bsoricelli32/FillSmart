/*
 * 3D icons: Microsoft Fluent Emoji (3D style, MIT license, see public/clay/LICENSE.txt),
 * recolored to one violet clay ramp (green, coral and white variants for meaning) so they read as one set.
 */
export type ClayName = "gaspump" | "bell" | "car" | "moneybag" | "chart" | "barchart" | "wallet" | "card" | "pin" | "camera" | "calendar" | "coins" | "gauge" | "check" | "plus" | "drop" | "trendup" | "trenddown" | "user" | "gear" | "receipt" | "wrench" | "alarm" | "bulb" | "flag" | "map";
export type ClayTone = "violet" | "green" | "coral" | "white";

export function Clay({ name, size = 32, tone = "violet", label }: { name: ClayName; size?: number; tone?: ClayTone; label?: string }) {
  const src = `/clay/${name}${tone === "violet" ? "" : `-${tone}`}.png`;
  // The render has padding around the glyph, so draw it a bit larger than the slot.
  return (
    <span style={{ width: size, height: size, flex: "none", display: "inline-flex", alignItems: "center", justifyContent: "center", overflow: "visible" }}>
      <img src={src} alt={label ?? ""} aria-hidden={label ? undefined : true} width={size * 1.1} height={size * 1.1} draggable={false} style={{ maxWidth: "none", pointerEvents: "none", filter: "drop-shadow(0 5px 6px rgba(74,40,140,.18))" }} />
    </span>
  );
}
