#!/usr/bin/env node
/**
 * Verifies that every value served by this app's APIs matches the official sources
 * (DHM / NDRRMA BIPAD / DoE / DHM MFD). Fails (exit 1) on any invented, altered or
 * stale value, or if a feed stops returning data.
 *
 * Air quality: an empty station list is accepted only when BIPAD itself has
 * no reading inside the 3-hour window. The check still fails if a fresh reading
 * was dropped, a served value does not match, or BIPAD cannot be read.
 *
 * Usage: BASE_URL=http://localhost:3000 node scripts/verify-data.mjs
 */

const BASE_URL = (process.env.BASE_URL || "http://localhost:3000").replace(/\/$/, "");
const BIPAD = "https://bipadportal.gov.np/api/v1";
const UA = { "User-Agent": "Mozilla/5.0 (NepalWeatherTracker data check)", Accept: "application/json" };
const HOUR = 3600 * 1000;
const SLACK = 20 * 60 * 1000; // our 5-min cache + source update interval

const failures = [];
const notes = [];
const warnings = [];
const fail = (feed, msg) => failures.push(`[${feed}] ${msg}`);
const now = Date.now();
const ageOk = (iso, maxMs) => {
  const t = Date.parse(iso);
  return Number.isFinite(t) && t <= now + 5 * 60 * 1000 && now - t <= maxMs + SLACK;
};

async function getJson(url, init = {}) {
  const res = await fetch(url, { ...init, headers: { ...UA, ...(init.headers || {}) } });
  if (!res.ok) throw new Error(`${url} -> HTTP ${res.status}`);
  return res.json();
}

async function check(feed, fn) {
  try {
    await fn();
  } catch (err) {
    fail(feed, `check crashed: ${err.message}`);
  }
}

const dhmStatus = (raw) => {
  const s = (raw || "").toUpperCase();
  if (s.includes("ABOVE DANGER")) return "Danger";
  if (s.includes("ABOVE WARNING")) return "Warning";
  return "Normal";
};
const r2 = (v) => (v === null || v === undefined ? null : Number(Number(v).toFixed(2)));

await check("dhm rivers", async () => {
  const [app, raw] = await Promise.all([getJson(`${BASE_URL}/api/dhm`), getJson(`${BIPAD}/river-stations/?limit=1000`)]);
  const byId = new Map(raw.results.map((r) => [r.id, r]));
  if (!app.success || !app.rivers?.length) return fail("dhm rivers", "no stations returned");
  let exact = 0;
  for (const s of app.rivers) {
    const r = byId.get(s.id);
    if (!r) { fail("dhm rivers", `${s.name}: id ${s.id} not in BIPAD`); continue; }
    if (!ageOk(s.waterLevelOn, 24 * HOUR)) fail("dhm rivers", `${s.name}: stale reading ${s.waterLevelOn}`);
    if (r2(r.warningLevel) !== s.warningLevelM) fail("dhm rivers", `${s.name}: warning level ${s.warningLevelM} ≠ DHM ${r.warningLevel}`);
    if (r2(r.dangerLevel) !== s.dangerLevelM) fail("dhm rivers", `${s.name}: danger level ${s.dangerLevelM} ≠ DHM ${r.dangerLevel}`);
    if (r.waterLevelOn === s.waterLevelOn) {
      exact++;
      if (r2(r.waterLevel) !== s.waterLevelM) fail("dhm rivers", `${s.name}: WL ${s.waterLevelM} ≠ DHM ${r.waterLevel}`);
      if (dhmStatus(r.status) !== s.status) fail("dhm rivers", `${s.name}: status ${s.status} ≠ DHM ${r.status}`);
    }
  }
  notes.push(`dhm rivers: ${app.rivers.length} checked, ${exact} exact-matched on same timestamp`);
});

await check("rain", async () => {
  const [app, raw] = await Promise.all([getJson(`${BASE_URL}/api/rain`), getJson(`${BIPAD}/rain-stations/?limit=1000`)]);
  const byId = new Map(raw.results.map((r) => [r.id, r]));
  if (!app.success || !app.stations?.length) return fail("rain", "no stations returned");
  let exact = 0;
  for (const s of app.stations) {
    const r = byId.get(s.id);
    if (!r) { fail("rain", `${s.name}: id ${s.id} not in BIPAD`); continue; }
    if (!ageOk(s.measuredOn, 3 * HOUR)) fail("rain", `${s.name}: stale reading ${s.measuredOn}`);
    if (r.measuredOn === s.measuredOn) {
      exact++;
      const av = new Map((r.averages || []).map((a) => [a.interval, a.value]));
      const pairs = [[1, s.rain1h], [3, s.rain3h], [6, s.rain6h], [12, s.rain12h], [24, s.rain24h]];
      for (const [h, v] of pairs) {
        if ((av.get(h) ?? null) !== v) fail("rain", `${s.name}: ${h}h ${v} ≠ DHM ${av.get(h)}`);
      }
    }
  }
  notes.push(`rain: ${app.stations.length} checked, ${exact} exact-matched on same timestamp`);
});

await check("aqi", async () => {
  const [app, raw] = await Promise.all([getJson(`${BASE_URL}/api/aqi`), getJson(`${BIPAD}/pollution-stations/?limit=200`)]);
  const results = raw.results || [];
  const byId = new Map(results.map((r) => [r.id, r]));
  if (!app.success) return fail("aqi", "feed returned success=false");

  // Same window the app uses. ageOk() adds slack only for values the app already served.
  const appWouldServe = (r) => {
    const coords = r.point?.coordinates;
    if (!coords || coords.length < 2 || r.aqi == null || !Number.isFinite(r.aqi) || r.aqi < 0) return false;
    const t = Date.parse(r.dateTime || "");
    return Number.isFinite(t) && t <= now + 5 * 60 * 1000 && now - t <= 3 * HOUR;
  };
  const freshSource = results.filter(appWouldServe);
  let newest = null;
  for (const r of results) {
    const t = Date.parse(r.dateTime || "");
    if (!Number.isFinite(t) || t > now + 5 * 60 * 1000) continue;
    if (!newest || t > newest.t) newest = { t, iso: r.dateTime };
  }
  if (newest && app.newestReading !== newest.iso) {
    fail("aqi", `newestReading ${app.newestReading ?? "missing"} ≠ source ${newest.iso}`);
  }

  if (!app.stations?.length) {
    if (freshSource.length) {
      return fail("aqi", `source has ${freshSource.length} fresh stations but the app returned none`);
    }
    const when = newest ? newest.iso : "no timestamp";
    warnings.push(
      `aqi: Department of Environment via BIPAD has no reading within 3h (newest ${when}). The app returned no stations and did not serve the stale values.`
    );
    return;
  }

  let exact = 0;
  for (const s of app.stations) {
    const r = byId.get(s.id);
    if (!r) { fail("aqi", `${s.name}: id ${s.id} not in BIPAD`); continue; }
    if (!ageOk(s.measuredOn, 3 * HOUR)) fail("aqi", `${s.name}: stale reading ${s.measuredOn}`);
    if (r.dateTime === s.measuredOn) {
      exact++;
      if (Math.round(r.aqi) !== s.aqi) fail("aqi", `${s.name}: AQI ${s.aqi} ≠ source ${r.aqi}`);
    }
  }
  notes.push(`aqi: ${app.stations.length} checked, ${exact} exact-matched on same timestamp`);
});

await check("ndrrma alerts", async () => {
  const [app, raw] = await Promise.all([
    getJson(`${BASE_URL}/api/ndrrma`),
    getJson(`${BIPAD}/alert/?limit=300&ordering=-started_on`),
  ]);
  if (!app.success) return fail("ndrrma alerts", "feed returned success=false");
  const byId = new Map(raw.results.map((r) => [r.id, r]));
  for (const a of app.alerts) {
    const r = byId.get(a.id);
    if (!r) { fail("ndrrma alerts", `alert ${a.id} not in BIPAD`); continue; }
    if (r.title !== a.title) fail("ndrrma alerts", `alert ${a.id}: title differs`);
    if ((r.startedOn || r.createdOn) !== a.startedOn) fail("ndrrma alerts", `alert ${a.id}: start time differs`);
    const expired = r.expireOn ? Date.parse(r.expireOn) < now - SLACK : !ageOk(a.startedOn, 72 * HOUR);
    if (expired) fail("ndrrma alerts", `alert ${a.id} is no longer active`);
  }
  notes.push(`ndrrma alerts: ${app.alerts.length} checked`);
});

await check("incidents", async () => {
  const [app, raw] = await Promise.all([
    getJson(`${BASE_URL}/api/incidents`),
    getJson(`${BIPAD}/incident/?limit=500&ordering=-incident_on&expand=loss`),
  ]);
  if (!app.success) return fail("incidents", "feed returned success=false");
  const byId = new Map(raw.results.map((r) => [r.id, r]));
  for (const i of app.incidents) {
    const r = byId.get(i.id);
    if (!r) { fail("incidents", `incident ${i.id} not in BIPAD`); continue; }
    if (!r.verified || !r.approved) fail("incidents", `incident ${i.id} not verified/approved`);
    if (r.incidentOn !== i.incidentOn) fail("incidents", `incident ${i.id}: date differs`);
    if (Date.parse(i.incidentOn) > now + 5 * 60 * 1000) fail("incidents", `incident ${i.id}: future date`);
    if ((r.loss?.peopleDeathCount || 0) !== i.deaths) fail("incidents", `incident ${i.id}: deaths ${i.deaths} ≠ ${r.loss?.peopleDeathCount}`);
  }
  notes.push(`incidents: ${app.incidents.length} checked`);
});

await check("dhm forecast", async () => {
  const [app, raw] = await Promise.all([
    getJson(`${BASE_URL}/api/dhm-forecast`),
    getJson("https://dhm.gov.np/mfd/api/country-forecast"),
  ]);
  if (!app.success) return fail("dhm forecast", "feed returned success=false");
  // Our copy may be up to 30 min behind; only compare when it is the same bulletin
  if (app.issuedAt === raw.issue_date) {
    const clean = (v) => (v || "").replace(/<[^>]+>/g, " ").replace(/&nbsp;/g, " ").replace(/\s+/g, " ").trim();
    if (app.periods[0].en !== clean(raw.en_text_1)) fail("dhm forecast", "period 1 text differs from DHM");
    if (app.periods[1].en !== clean(raw.en_text_2)) fail("dhm forecast", "period 2 text differs from DHM");
  } else if (!ageOk(app.issuedAt, 24 * HOUR)) {
    fail("dhm forecast", `bulletin is older than 24h (${app.issuedAt})`);
  }
  notes.push(`dhm forecast: issued ${app.issuedAt}`);
});

await check("roads", async () => {
  const [app, raw, rawText] = await Promise.all([
    getJson(`${BASE_URL}/api/roads`),
    getJson(`${BIPAD}/highway/?limit=300&ordering=-created_on`),
    fetch(`${BASE_URL}/api/roads`).then((r) => r.text()),
  ]);
  if (!app.success) return fail("roads", "feed returned success=false");
  // Privacy: contact names / phone numbers must never be passed through
  if (/contact|remarks|effortsBeingMade/i.test(rawText)) fail("roads", "response contains contact/remarks fields");
  if (/(?:\+?977[- ]?)?9[678]\d{8}/.test(rawText)) fail("roads", "response contains a phone number");
  const byId = new Map(raw.results.map((r) => [r.id, r]));
  for (const r of app.roads) {
    const src = byId.get(r.id);
    if (!src) { fail("roads", `road ${r.id} not in BIPAD`); continue; }
    if (src.status !== r.status) fail("roads", `road ${r.id}: status ${r.status} ≠ DoR ${src.status}`);
    if ((src.closureReason || undefined) !== (r.reason || undefined) && src.closureReason?.trim() !== r.reason) fail("roads", `road ${r.id}: reason differs`);
  }
  notes.push(`roads: ${app.roads.length} checked (${app.closed} closed, ${app.partial} partly open)`);
});

await check("dhm cities", async () => {
  const [app, fc, obs] = await Promise.all([
    getJson(`${BASE_URL}/api/dhm-cities`),
    getJson("https://dhm.gov.np/mfd/api/weather"),
    getJson("https://dhm.gov.np/mfd/api/manual-observation"),
  ]);
  if (!app.success || !app.cities?.length) return fail("dhm cities", "no cities returned");
  const fcById = new Map(fc.stations.map((s) => [s.id, s]));
  const obsById = new Map(obs.stations.map((s) => [s.id, s]));
  let compared = 0;
  for (const c of app.cities) {
    const f = fcById.get(c.id);
    if (f && app.forecastIssuedAt === fc.datetime) {
      compared++;
      for (const p of c.forecast) {
        const day = { today: 1, tonight: 2, tomorrow: 3 }[p.period];
        const src = f.manual_forecast.find((x) => x.day === day);
        if (!src) { fail("dhm cities", `${c.name}: period ${p.period} not in DHM feed`); continue; }
        if (src.from_temperature !== p.tempFrom || src.to_temperature !== p.tempTo || src.rain_probability !== p.rainChance)
          fail("dhm cities", `${c.name} ${p.period}: forecast values differ from DHM`);
      }
    }
    const o = obsById.get(c.id);
    if (o && c.observed && app.observedIssuedAt === obs.issue_date) {
      if (o.max_temperature !== c.observed.maxTemp || o.min_temperature !== c.observed.minTemp)
        fail("dhm cities", `${c.name}: observed temperature differs from DHM`);
      const rain = o.rainfall === 0.01 ? 0 : o.rainfall;
      if (rain !== c.observed.rainfallMm) fail("dhm cities", `${c.name}: observed rainfall differs from DHM`);
    }
  }
  notes.push(`dhm cities: ${app.cities.length} checked, ${compared} forecasts compared`);
});

await check("station history", async () => {
  // Spot-check one live river gauge's history against BIPAD
  const rivers = await getJson(`${BASE_URL}/api/dhm`);
  const st = rivers.rivers?.[0];
  if (!st) return fail("station history", "no river station to sample");
  const app = await getJson(`${BASE_URL}/api/station-history?kind=river&id=${st.id}`);
  if (!app.success) return fail("station history", "history returned success=false");
  const since = new Date(Date.now() - 24 * HOUR).toISOString();
  const raw = await getJson(`${BIPAD}/river/?limit=1000&station=${st.id}&water_level_on__gt=${since}&ordering=water_level_on`);
  const rawByTime = new Map(raw.results.filter((r) => typeof r.waterLevel === "number").map((r) => [r.waterLevelOn, r.waterLevel]));
  for (const p of app.points) {
    if (!rawByTime.has(p.t)) continue; // outside the raw window after our cache
    if (Number(rawByTime.get(p.t).toFixed(3)) !== p.v) fail("station history", `${st.name} ${p.t}: ${p.v} ≠ ${rawByTime.get(p.t)}`);
  }
  notes.push(`station history: ${st.name}, ${app.points.length} points checked`);
});

console.log(`Data check against ${BASE_URL}`);
notes.forEach((n) => console.log("  ✓ " + n));
warnings.forEach((w) => {
  // stdout, so this stays ahead of the final summary in the Actions log.
  console.log("  ! " + w);
  if (process.env.GITHUB_ACTIONS) console.log(`::warning title=Air quality source is stale::${w}`);
});
if (failures.length) {
  console.error(`\n${failures.length} problem(s):`);
  failures.slice(0, 100).forEach((f) => console.error("  ✗ " + f));
  process.exit(1);
}
console.log("\nAll served data matches the official sources.");
