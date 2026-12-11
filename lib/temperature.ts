import { DistrictWeatherSummary } from "./types";

/** One decimal, matching the Open-Meteo value the app already stores. */
export function fmtTemp(n: number | null | undefined): string {
  if (n == null || !Number.isFinite(n)) return "—";
  const rounded = Math.round(n * 10) / 10;
  return Number.isInteger(rounded) ? String(rounded) : rounded.toFixed(1);
}

export function todayMin(d: DistrictWeatherSummary): number | null {
  const v = d.daily.temperatureMin?.[0];
  return typeof v === "number" && Number.isFinite(v) ? v : null;
}

export function todayMax(d: DistrictWeatherSummary): number | null {
  const v = d.daily.temperatureMax?.[0];
  return typeof v === "number" && Number.isFinite(v) ? v : null;
}

/**
 * Colour for a model temperature on the map.
 * These steps only make the number easier to see. They are not a DHM warning.
 */
export function temperatureColor(celsius: number): string {
  if (celsius <= 0) return "#1D4ED8";
  if (celsius <= 5) return "#0284C7";
  if (celsius <= 10) return "#0891B2";
  if (celsius <= 15) return "#0F766E";
  if (celsius <= 20) return "#65A30D";
  if (celsius <= 25) return "#D97706";
  return "#C51D34";
}

export const TEMPERATURE_LEGEND: { color: string; range: string }[] = [
  { color: "#1D4ED8", range: "≤ 0°C" },
  { color: "#0284C7", range: "> 0 – 5°C" },
  { color: "#0891B2", range: "> 5 – 10°C" },
  { color: "#0F766E", range: "> 10 – 15°C" },
  { color: "#65A30D", range: "> 15 – 20°C" },
  { color: "#D97706", range: "> 20 – 25°C" },
  { color: "#C51D34", range: "> 25°C" },
];

export function coldestDistrict(
  districts: DistrictWeatherSummary[],
  pick: (d: DistrictWeatherSummary) => number | null
): { district: DistrictWeatherSummary; value: number } | null {
  let best: { district: DistrictWeatherSummary; value: number } | null = null;
  for (const district of districts) {
    const value = pick(district);
    if (value == null) continue;
    if (!best || value < best.value) best = { district, value };
  }
  return best;
}

export function warmestDistrict(
  districts: DistrictWeatherSummary[],
  pick: (d: DistrictWeatherSummary) => number | null
): { district: DistrictWeatherSummary; value: number } | null {
  let best: { district: DistrictWeatherSummary; value: number } | null = null;
  for (const district of districts) {
    const value = pick(district);
    if (value == null) continue;
    if (!best || value > best.value) best = { district, value };
  }
  return best;
}
