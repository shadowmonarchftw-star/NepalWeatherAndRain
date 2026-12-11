"use client";

import React from "react";
import { Thermometer, ArrowUpRight, Sun } from "lucide-react";
import { DistrictWeatherSummary } from "@/lib/types";
import { DhmCityWeather as City } from "@/app/api/dhm-cities/route";
import { Language } from "@/lib/translations";
import SourceTag from "@/components/SourceTag";
import { coldestDistrict, fmtTemp, todayMax, todayMin, warmestDistrict } from "@/lib/temperature";

interface Props {
  districts: DistrictWeatherSummary[];
  cities: City[];
  observedIssuedAt: string | null;
  lang: Language;
  onFocusDistrict?: (districtId: string) => void;
  onFocusCoords?: (coords: [number, number]) => void;
}

function placeName(d: DistrictWeatherSummary, lang: Language) {
  return lang === "np" ? d.nepaliName : d.districtName;
}

export default function WinterTemperatures({
  districts,
  cities,
  observedIssuedAt,
  lang,
  onFocusDistrict,
  onFocusCoords,
}: Props) {
  const np = lang === "np";
  const now = coldestDistrict(districts, (d) =>
    Number.isFinite(d.current.temperature) ? d.current.temperature : null
  );
  const low = coldestDistrict(districts, todayMin);
  const high = warmestDistrict(districts, todayMax);

  const measured = cities
    .map((c) => ({ city: c, min: c.observed?.minTemp ?? null, max: c.observed?.maxTemp ?? null }))
    .filter((c) => c.min != null) as { city: City; min: number; max: number | null }[];
  const coldestMeasured = measured.reduce<(typeof measured)[number] | null>(
    (best, c) => (!best || c.min < best.min ? c : best),
    null
  );

  const card =
    "p-3 sm:p-3.5 rounded-2xl bg-white dark:bg-[#0F172A] border border-slate-200 dark:border-slate-800 shadow-sm flex flex-col justify-between min-h-[108px]";

  return (
    <section className="space-y-2">
      <div className="flex flex-wrap items-end justify-between gap-1">
        <h2 className="text-sm sm:text-base font-bold tracking-tight text-slate-900 dark:text-white">
          {np ? "तापक्रम" : "Temperature"}
        </h2>
        <p className="text-[11px] text-slate-500 dark:text-slate-400">
          {np
            ? "जिल्ला अङ्क मोडेल पूर्वानुमान हो। सहरको न्यूनतम DHM को मापन हो।"
            : "District numbers are a model forecast. The city minimum is a DHM measurement."}
        </p>
      </div>
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-3">
        <button
          type="button"
          disabled={!now}
          onClick={() => now && onFocusDistrict?.(now.district.districtId)}
          className={`${card} text-left hover:border-[#003893] transition-all active:scale-[0.98] touch-manipulation disabled:cursor-default`}
        >
          <div className="flex items-center justify-between text-[11px] sm:text-xs text-slate-500 dark:text-slate-400 mb-1">
            <span className="font-semibold truncate">{np ? "अहिले सबैभन्दा चिसो" : "Coldest right now"}</span>
            <Thermometer className="w-3.5 h-3.5 text-[#0284C7] flex-shrink-0" />
          </div>
          <SourceTag kind="model" source="Open-Meteo" lang={lang} className="self-start mb-1" />
          <div className="flex items-baseline gap-1">
            <span className="text-xl sm:text-2xl font-black tabular-nums text-[#0284C7]">{fmtTemp(now?.value)}</span>
            <span className="text-[10px] font-bold text-slate-500">°C</span>
          </div>
          <div className="text-[11px] font-semibold text-slate-700 dark:text-slate-200 truncate flex items-center justify-between mt-1">
            <span className="truncate">{now ? placeName(now.district, lang) : np ? "उपलब्ध छैन" : "Unavailable"}</span>
            {now && <ArrowUpRight className="w-3 h-3 opacity-60 flex-shrink-0" />}
          </div>
        </button>

        <button
          type="button"
          disabled={!low}
          onClick={() => low && onFocusDistrict?.(low.district.districtId)}
          className={`${card} text-left hover:border-[#003893] transition-all active:scale-[0.98] touch-manipulation disabled:cursor-default`}
        >
          <div className="flex items-center justify-between text-[11px] sm:text-xs text-slate-500 dark:text-slate-400 mb-1">
            <span className="font-semibold truncate">{np ? "आजको न्यूनतम पूर्वानुमान" : "Forecast low today"}</span>
            <Thermometer className="w-3.5 h-3.5 text-[#1D4ED8] flex-shrink-0" />
          </div>
          <SourceTag kind="model" source="Open-Meteo" lang={lang} className="self-start mb-1" />
          <div className="flex items-baseline gap-1">
            <span className="text-xl sm:text-2xl font-black tabular-nums text-[#1D4ED8]">{fmtTemp(low?.value)}</span>
            <span className="text-[10px] font-bold text-slate-500">°C</span>
          </div>
          <div className="text-[11px] font-semibold text-slate-700 dark:text-slate-200 truncate flex items-center justify-between mt-1">
            <span className="truncate">{low ? placeName(low.district, lang) : np ? "उपलब्ध छैन" : "Unavailable"}</span>
            {low && <ArrowUpRight className="w-3 h-3 opacity-60 flex-shrink-0" />}
          </div>
        </button>

        <button
          type="button"
          disabled={!high}
          onClick={() => high && onFocusDistrict?.(high.district.districtId)}
          className={`${card} text-left hover:border-[#003893] transition-all active:scale-[0.98] touch-manipulation disabled:cursor-default`}
        >
          <div className="flex items-center justify-between text-[11px] sm:text-xs text-slate-500 dark:text-slate-400 mb-1">
            <span className="font-semibold truncate">{np ? "आजको अधिकतम पूर्वानुमान" : "Forecast high today"}</span>
            <Sun className="w-3.5 h-3.5 text-[#D97706] flex-shrink-0" />
          </div>
          <SourceTag kind="model" source="Open-Meteo" lang={lang} className="self-start mb-1" />
          <div className="flex items-baseline gap-1">
            <span className="text-xl sm:text-2xl font-black tabular-nums text-[#D97706]">{fmtTemp(high?.value)}</span>
            <span className="text-[10px] font-bold text-slate-500">°C</span>
          </div>
          <div className="text-[11px] font-semibold text-slate-700 dark:text-slate-200 truncate flex items-center justify-between mt-1">
            <span className="truncate">{high ? placeName(high.district, lang) : np ? "उपलब्ध छैन" : "Unavailable"}</span>
            {high && <ArrowUpRight className="w-3 h-3 opacity-60 flex-shrink-0" />}
          </div>
        </button>

        <button
          type="button"
          disabled={!coldestMeasured}
          onClick={() => coldestMeasured && onFocusCoords?.(coldestMeasured.city.coordinates)}
          className={`${card} text-left hover:border-[#003893] transition-all active:scale-[0.98] touch-manipulation disabled:cursor-default`}
        >
          <div className="flex items-center justify-between text-[11px] sm:text-xs text-slate-500 dark:text-slate-400 mb-1">
            <span className="font-semibold truncate">{np ? "सबैभन्दा चिसो मापन" : "Coldest measured low"}</span>
            <Thermometer className="w-3.5 h-3.5 text-emerald-600 flex-shrink-0" />
          </div>
          <SourceTag kind="measured" source="DHM" time={observedIssuedAt} lang={lang} className="self-start mb-1" />
          <div className="flex items-baseline gap-1">
            <span className="text-xl sm:text-2xl font-black tabular-nums text-emerald-700 dark:text-emerald-300">
              {fmtTemp(coldestMeasured?.min)}
            </span>
            <span className="text-[10px] font-bold text-slate-500">°C</span>
          </div>
          <div className="text-[11px] font-semibold text-slate-700 dark:text-slate-200 truncate flex items-center justify-between mt-1">
            <span className="truncate">
              {coldestMeasured
                ? np && coldestMeasured.city.nepaliName
                  ? coldestMeasured.city.nepaliName.trim()
                  : coldestMeasured.city.name
                : np
                ? "उपलब्ध छैन"
                : "Unavailable"}
            </span>
            {coldestMeasured && <ArrowUpRight className="w-3 h-3 opacity-60 flex-shrink-0" />}
          </div>
        </button>
      </div>
    </section>
  );
}
