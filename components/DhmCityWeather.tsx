"use client";

import React, { useState } from "react";
import { MapPin, ChevronDown } from "lucide-react";
import { DhmCityWeather as City } from "@/app/api/dhm-cities/route";
import { Language } from "@/lib/translations";
import SourceTag from "@/components/SourceTag";
import { fmtTemp } from "@/lib/temperature";

interface Props {
  cities: City[];
  forecastIssuedAt: string | null;
  observedIssuedAt: string | null;
  onFocus?: (coords: [number, number]) => void;
  lang?: Language;
}

const PERIOD = {
  today: { en: "Today", np: "आज" },
  tonight: { en: "Tonight", np: "आज राति" },
  tomorrow: { en: "Tomorrow", np: "भोलि" },
};


const DEFAULT_VISIBLE = 3;
// Shown first (and so in the default 3); every other city keeps DHM's order
const FIRST_CITIES = ["Kathmandu", "Pokhara", "Biratnagar"];
const rank = (c: City) => {
  const i = FIRST_CITIES.indexOf(c.name);
  return i === -1 ? FIRST_CITIES.length : i;
};

type Period = City["forecast"][number];

const forecastCell = (f: Period, np: boolean) => (
  <>
    <div className="text-slate-700 dark:text-slate-300">{np ? f.weatherNe || f.weather : f.weather || f.weatherNe}</div>
    <div className="text-[10px] text-slate-500 dark:text-slate-400">
      {f.tempFrom !== null && f.tempTo !== null ? `${f.tempFrom}–${f.tempTo} °C` : ""}
      {f.rainChance !== null ? ` · ${np ? "वर्षा सम्भावना" : "rain"} ${f.rainChance}%` : ""}
    </div>
  </>
);

const observedTemp = (c: City) => (c.observed ? `${c.observed.maxTemp ?? "—"} / ${c.observed.minTemp ?? "—"} °C` : "—");

const observedRain = (c: City, np: boolean) =>
  c.observed ? (c.observed.trace ? (np ? "नगण्य" : "Trace") : c.observed.rainfallMm !== null ? `${c.observed.rainfallMm} mm` : "—") : "—";

export default function DhmCityWeather({ cities, forecastIssuedAt, observedIssuedAt, onFocus, lang = "en" }: Props) {
  const np = lang === "np";
  const periods = cities.find((c) => c.forecast.length > 0)?.forecast.map((p) => p.period) || [];
  const [showAll, setShowAll] = useState(false);
  const ordered = [...cities].sort((a, b) => rank(a) - rank(b));
  const visible = showAll ? ordered : ordered.slice(0, DEFAULT_VISIBLE);

  return (
    <div className="rounded-2xl bg-white dark:bg-[#0F172A] border border-slate-200 dark:border-slate-800 p-3.5 sm:p-5 shadow-sm text-slate-900 dark:text-white transition-colors">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1 pb-2.5 border-b border-slate-200 dark:border-slate-800">
        <h3 className="text-sm sm:text-base font-bold tracking-tight">
          {np ? "DHM सहर पूर्वानुमान तथा मापन" : "DHM City Forecasts & Observations"}
        </h3>
        <div className="flex flex-wrap items-center gap-1.5">
          <SourceTag
            kind="official"
            label={np ? "आधिकारिक पूर्वानुमान" : "Official forecast"}
            source="DHM"
            time={forecastIssuedAt}
            timeVerb="issued"
            lang={lang}
          />
          <SourceTag kind="measured" source="DHM" time={observedIssuedAt} lang={lang} />
        </div>
      </div>

      {cities.length > 0 && (() => {
        const withMin = cities.filter((c) => c.observed?.minTemp != null);
        const withMax = cities.filter((c) => c.observed?.maxTemp != null);
        const cold = withMin.reduce<City | null>((best, c) => (!best || (c.observed!.minTemp as number) < (best.observed!.minTemp as number) ? c : best), null);
        const warm = withMax.reduce<City | null>((best, c) => (!best || (c.observed!.maxTemp as number) > (best.observed!.maxTemp as number) ? c : best), null);
        if (!cold && !warm) return null;
        const label = (c: City) => (np && c.nepaliName ? c.nepaliName.trim() : c.name);
        return (
          <p className="mt-2.5 text-xs text-slate-600 dark:text-slate-300">
            {cold && (
              <>
                {np ? "मापन न्यूनतम" : "Measured low"}{" "}
                <b className="tabular-nums">{fmtTemp(cold.observed?.minTemp)}°C</b> {label(cold)}
              </>
            )}
            {cold && warm && " · "}
            {warm && (
              <>
                {np ? "मापन अधिकतम" : "Measured high"}{" "}
                <b className="tabular-nums">{fmtTemp(warm.observed?.maxTemp)}°C</b> {label(warm)}
              </>
            )}
          </p>
        );
      })()}

      {cities.length === 0 ? (
        <p className="mt-3 text-xs text-slate-500 dark:text-slate-400">
          {np ? "DHM सहर मौसम हाल उपलब्ध छैन।" : "DHM city weather is currently unavailable."}
        </p>
      ) : (
        <>
        {/* Phones: one card per city, so nothing is hidden off-screen */}
        <div className="mt-3 sm:hidden space-y-2">
          {visible.map((c) => (
            <div key={c.id} className="p-2.5 rounded-xl border border-slate-200 dark:border-slate-800 text-xs">
              <button onClick={() => onFocus?.(c.coordinates)} className="font-semibold hover:underline flex items-center gap-1 text-left">
                <MapPin className="w-3 h-3 text-slate-400 flex-shrink-0" />
                {np && c.nepaliName ? c.nepaliName.trim() : c.name}
              </button>
              <div className="mt-1.5 space-y-1">
                {periods.map((p) => {
                  const f = c.forecast.find((x) => x.period === p);
                  return (
                    <div key={p} className="flex gap-2">
                      <span className="w-16 flex-shrink-0 font-semibold text-slate-500 dark:text-slate-400">{np ? PERIOD[p].np : PERIOD[p].en}</span>
                      <div className="min-w-0">{f ? forecastCell(f, np) : "—"}</div>
                    </div>
                  );
                })}
                <div className="flex gap-2 pt-1 border-t border-slate-100 dark:border-slate-800">
                  <span className="w-16 flex-shrink-0 font-semibold text-slate-500 dark:text-slate-400">{np ? "मापन" : "Measured"}</span>
                  <span className="tabular-nums">
                    {observedTemp(c)} · {np ? "वर्षा" : "rain"} <span className="font-semibold">{observedRain(c, np)}</span>
                  </span>
                </div>
              </div>
            </div>
          ))}
        </div>

        <div className="mt-3 hidden sm:block overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-800">
          <table className="w-full text-xs tabular-nums">
            <thead className="bg-slate-50 dark:bg-[#0A0F1A] text-slate-500 dark:text-slate-400 text-left">
              <tr>
                <th className="font-semibold py-2 px-2.5">{np ? "सहर" : "City"}</th>
                {periods.map((p) => (
                  <th key={p} className="font-semibold py-2 px-2">
                    {np ? PERIOD[p].np : PERIOD[p].en}
                  </th>
                ))}
                <th className="font-semibold py-2 px-2 text-right">{np ? "अधिकतम / न्यूनतम" : "Max / Min"}</th>
                <th className="font-semibold py-2 px-2.5 text-right">{np ? "वर्षा" : "Rainfall"}</th>
              </tr>
            </thead>
            <tbody>
              {visible.map((c) => (
                <tr key={c.id} className="border-t border-slate-200 dark:border-slate-800 align-top">
                  <td className="py-1.5 px-2.5">
                    <button onClick={() => onFocus?.(c.coordinates)} className="font-semibold hover:underline flex items-center gap-1 text-left">
                      <MapPin className="w-3 h-3 text-slate-400 flex-shrink-0" />
                      {np && c.nepaliName ? c.nepaliName.trim() : c.name}
                    </button>
                  </td>
                  {periods.map((p) => {
                    const f = c.forecast.find((x) => x.period === p);
                    return (
                      <td key={p} className="py-1.5 px-2 min-w-[140px]">
                        {f ? forecastCell(f, np) : "—"}
                      </td>
                    );
                  })}
                  <td className="py-1.5 px-2 text-right whitespace-nowrap">
                    {observedTemp(c)}
                  </td>
                  <td className="py-1.5 px-2.5 text-right whitespace-nowrap font-semibold">
                    {observedRain(c, np)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {cities.length > DEFAULT_VISIBLE && (
          <button
            onClick={() => setShowAll(!showAll)}
            className="mt-2.5 mx-auto flex items-center gap-1.5 px-4 py-1.5 rounded-xl bg-slate-100 dark:bg-[#0A0F1A] border border-slate-200 dark:border-slate-800 text-xs font-bold text-slate-700 dark:text-slate-200 touch-manipulation"
          >
            <ChevronDown className={`w-3.5 h-3.5 transition-transform ${showAll ? "rotate-180" : ""}`} />
            {showAll
              ? np ? "कम देखाउनुहोस्" : "Show less"
              : np ? `सबै ${cities.length} सहर देखाउनुहोस्` : `Show all ${cities.length} cities`}
          </button>
        )}
        </>
      )}
      <p className="mt-2 text-[10px] text-slate-500 dark:text-slate-400">
        {np
          ? "पूर्वानुमान: DHM को आधिकारिक सहर पूर्वानुमान। अधिकतम/न्यूनतम तापक्रम र वर्षा: DHM मौसम केन्द्रको मापन (माथि उल्लेखित समयमा जारी)। स्रोत: dhm.gov.np/mfd"
          : "Forecast: DHM's official city forecast. Max/Min and rainfall: measured at DHM weather stations, as issued at the time above. Source: dhm.gov.np/mfd"}
      </p>
    </div>
  );
}
