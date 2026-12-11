"use client";

import React, { useState, useMemo } from "react";
import { Search, MapPin, CloudRain, Mountain, Gauge, Thermometer } from "lucide-react";
import { DistrictWeatherSummary, ObservedDistrictRain } from "@/lib/types";
import { Language, TRANSLATIONS } from "@/lib/translations";
import SourceTag from "@/components/SourceTag";
import { RAIN_BAND_LABEL } from "@/lib/alertCalculator";
import { fmtTemp, temperatureColor, todayMax, todayMin } from "@/lib/temperature";

interface DistrictSelectorProps {
  districts: DistrictWeatherSummary[];
  selectedDistrictId?: string;
  onSelectDistrict: (districtId: string) => void;
  lang?: Language;
  observedRain?: Record<string, ObservedDistrictRain>;
}

export default function DistrictSelector({
  districts,
  selectedDistrictId,
  onSelectDistrict,
  lang = "en",
  observedRain = {},
}: DistrictSelectorProps) {
  const [searchTerm, setSearchTerm] = useState("");
  const [activeProvinceId, setActiveProvinceId] = useState(0);
  const [alertFilter, setAlertFilter] = useState<string>("all");
  const [sortBy, setSortBy] = useState<"coldNow" | "lowToday" | "warmNow" | "rain">("coldNow");
  const t = TRANSLATIONS[lang];

  const PROVINCE_TABS = [
    { id: 0, name: t.allDistricts },
    { id: 1, name: lang === "np" ? "कोशी" : "Koshi" },
    { id: 2, name: lang === "np" ? "मधेश" : "Madhesh" },
    { id: 3, name: lang === "np" ? "बागमती" : "Bagmati" },
    { id: 4, name: lang === "np" ? "गण्डकी" : "Gandaki" },
    { id: 5, name: lang === "np" ? "लुम्बिनी" : "Lumbini" },
    { id: 6, name: lang === "np" ? "कर्णाली" : "Karnali" },
    { id: 7, name: lang === "np" ? "सुदूरपश्चिम" : "Sudurpashchim" },
  ];

  const filteredDistricts = useMemo(() => {
    const list = districts.filter((d) => {
      if (activeProvinceId !== 0 && d.provinceId !== activeProvinceId) return false;
      if (alertFilter !== "all" && d.rainBand !== alertFilter) return false;
      if (searchTerm.trim() !== "") {
        const query = searchTerm.toLowerCase();
        return (
          d.districtName.toLowerCase().includes(query) ||
          d.nepaliName.includes(query) ||
          d.provinceName.toLowerCase().includes(query) ||
          d.basin.toLowerCase().includes(query)
        );
      }
      return true;
    });
    const value = (d: DistrictWeatherSummary) => {
      if (sortBy === "lowToday") return todayMin(d);
      if (sortBy === "rain") return d.total24hRain;
      return d.current.temperature;
    };
    return [...list].sort((a, b) => {
      const av = value(a);
      const bv = value(b);
      if (av == null && bv == null) return 0;
      if (av == null) return 1;
      if (bv == null) return -1;
      return sortBy === "warmNow" || sortBy === "rain" ? bv - av : av - bv;
    });
  }, [districts, activeProvinceId, alertFilter, searchTerm, sortBy]);

  return (
    <div className="rounded-2xl bg-white dark:bg-[#0F172A] border border-slate-200 dark:border-slate-800 p-3.5 sm:p-5 shadow-sm dark:shadow-lg text-slate-900 dark:text-white transition-colors">
      {/* Title & Search bar */}
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3 pb-3 sm:pb-4 border-b border-slate-200 dark:border-slate-800">
        <div>
          <h3 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white tracking-tight flex items-center gap-2">
            <MapPin className="w-4 h-4 sm:w-5 sm:h-5 text-[#C51D34]" />
            <span>{t.explorerTitle}</span>
          </h3>
          <p className="text-[11px] sm:text-xs text-slate-500 dark:text-slate-400">
            {t.explorerSubtitle}
          </p>
          <SourceTag kind="model" source="Open-Meteo" lang={lang} className="mt-1" />
        </div>

        {/* Search input */}
        <div className="relative w-full md:w-72">
          <Search className="absolute left-3 top-2.5 w-3.5 h-3.5 text-slate-400" />
          <input
            type="text"
            placeholder={t.searchPlaceholder}
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full pl-8 pr-7 py-1.5 sm:py-2 rounded-xl bg-slate-50 dark:bg-[#0A0F1A] border border-slate-200 dark:border-slate-800 text-xs text-slate-900 dark:text-white placeholder-slate-400 dark:placeholder-slate-500 focus:outline-none focus:border-[#003893]"
          />
          {searchTerm && (
            <button
              onClick={() => setSearchTerm("")}
              className="absolute right-2.5 top-2 sm:top-2.5 text-xs text-slate-400 hover:text-slate-900 dark:hover:text-white p-0.5"
            >
              ✕
            </button>
          )}
        </div>
      </div>

      {/* Filter Tabs */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 my-3">
        {/* Province Tabs */}
        <div className="flex flex-wrap items-center gap-1.5 pb-1">
          {PROVINCE_TABS.map((tab) => (
            <button
              key={tab.id}
              onClick={() => setActiveProvinceId(tab.id)}
              className={`px-2.5 sm:px-3 py-1 rounded-xl text-xs font-semibold transition-all whitespace-nowrap border flex-shrink-0 touch-manipulation ${
                activeProvinceId === tab.id
                  ? "bg-[#C51D34] text-white border-white/20 shadow-xs"
                  : "bg-slate-100 dark:bg-[#0A0F1A] text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white border-slate-200 dark:border-slate-800 hover:bg-slate-200 dark:hover:bg-[#1E293B]"
              }`}
            >
              {tab.name}
            </button>
          ))}
        </div>

        {/* Alert Filters */}
        <div className="flex flex-wrap items-center gap-1 self-start sm:self-auto">
          {[
            { id: "all", label: t.filterAll },
            ...(["veryHeavy", "heavy", "moderate"] as const).map((b) => ({
              id: b,
              label: lang === "np" ? RAIN_BAND_LABEL[b].np : RAIN_BAND_LABEL[b].en,
            })),
          ].map((f) => (
            <button
              key={f.id}
              onClick={() => setAlertFilter(f.id)}
              className={`px-2.5 py-0.5 rounded-lg text-[10px] font-bold uppercase transition-all whitespace-nowrap touch-manipulation ${
                alertFilter === f.id
                  ? f.id === "veryHeavy"
                    ? "bg-[#C51D34] text-white"
                    : f.id === "heavy"
                    ? "bg-amber-500 text-black font-extrabold"
                    : f.id === "moderate"
                    ? "bg-yellow-500 text-black font-extrabold"
                    : "bg-[#003893] text-white"
                  : "bg-slate-100 dark:bg-[#0A0F1A] text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white border border-slate-200 dark:border-slate-800"
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-1 mb-3">
        <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mr-1">
          {lang === "np" ? "क्रम" : "Sort"}
        </span>
        {(
          [
            ["coldNow", lang === "np" ? "अहिले चिसो" : "Coldest now"],
            ["lowToday", lang === "np" ? "आजको न्यूनतम" : "Lowest today"],
            ["warmNow", lang === "np" ? "अहिले न्यानो" : "Warmest now"],
            ["rain", lang === "np" ? "धेरै वर्षा" : "Most rain"],
          ] as const
        ).map(([id, label]) => (
          <button
            key={id}
            onClick={() => setSortBy(id)}
            className={`px-2.5 py-0.5 rounded-lg text-[10px] font-bold uppercase transition-all whitespace-nowrap touch-manipulation ${
              sortBy === id
                ? "bg-[#003893] text-white"
                : "bg-slate-100 dark:bg-[#0A0F1A] text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white border border-slate-200 dark:border-slate-800"
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {/* District Cards Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-3 max-h-[460px] overflow-y-auto pr-1">
        {filteredDistricts.length === 0 ? (
          <div className="col-span-full py-12 text-center text-slate-400 text-xs">
            {t.noDistrictsFound} &ldquo;{searchTerm}&rdquo;
          </div>
        ) : (
          filteredDistricts.map((d) => {
            const isSelected = selectedDistrictId === d.districtId;
            const isDanger = d.rainBand === "veryHeavy";
            const isWarning = d.rainBand === "heavy";

            const badgeBg = isDanger
              ? "bg-[#C51D34] text-white border-white/20 animate-pulse"
              : isWarning
              ? "bg-amber-100 dark:bg-amber-500/20 text-amber-800 dark:text-amber-300 border-amber-300 dark:border-amber-500/40"
              : "bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700";

            const name = lang === "np" ? d.nepaliName : d.districtName;

            return (
              <button
                key={d.districtId}
                onClick={() => onSelectDistrict(d.districtId)}
                className={`p-3 rounded-xl text-left transition-all border flex flex-col justify-between active:scale-[0.98] touch-manipulation ${
                  isSelected
                    ? "bg-blue-50 dark:bg-[#1E293B] border-[#003893] dark:border-cyan-400 ring-2 ring-[#003893]/20 dark:ring-cyan-400/40 shadow-md"
                    : isDanger
                    ? "bg-red-50/40 dark:bg-[#0A0F1A] border-red-200 dark:border-[#C51D34]/50 hover:bg-red-50 dark:hover:bg-[#162035]"
                    : "bg-slate-50 dark:bg-[#0A0F1A] border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700 hover:bg-white dark:hover:bg-[#162035]"
                }`}
              >
                <div>
                  <div className="flex items-start justify-between gap-1 mb-1">
                    <span className="font-bold text-xs text-slate-900 dark:text-white line-clamp-1">
                      {name}
                    </span>
                    <span className={`px-1.5 py-0.2 rounded-full text-[9px] font-extrabold uppercase border flex-shrink-0 ${badgeBg}`}>
                      {lang === "np" ? RAIN_BAND_LABEL[d.rainBand].np : RAIN_BAND_LABEL[d.rainBand].en}
                    </span>
                  </div>

                  <div className="text-[10px] text-slate-500 dark:text-slate-400 flex items-center justify-between mb-2">
                    <span>{lang === "np" ? d.districtName : d.nepaliName}</span>
                    <span className="text-slate-500 dark:text-slate-400 font-medium">{d.provinceName.split(" ")[0]}</span>
                  </div>
                </div>

                <div className="flex items-baseline justify-between gap-2 mb-2">
                  <span
                    className="text-lg font-black tabular-nums leading-none"
                    style={{ color: temperatureColor(d.current.temperature) }}
                    title={lang === "np" ? "अहिलेको तापक्रम (Open-Meteo मोडेल)" : "Temperature now (Open-Meteo model)"}
                  >
                    {fmtTemp(d.current.temperature)}°
                  </span>
                  <span className="text-[10px] tabular-nums text-slate-500 dark:text-slate-400 text-right">
                    <Thermometer className="w-3 h-3 inline-block mr-0.5 align-text-bottom" />
                    {lang === "np" ? "आज" : "Today"}{" "}
                    <b className="text-slate-700 dark:text-slate-200">{fmtTemp(todayMin(d))}°</b>
                    <span className="mx-0.5">–</span>
                    <b className="text-slate-700 dark:text-slate-200">{fmtTemp(todayMax(d))}°</b>
                  </span>
                </div>

                <div className="pt-2 border-t border-slate-200 dark:border-slate-800/80 flex items-center justify-between">
                  <div className="flex flex-col gap-0.5 text-[10px] tabular-nums">
                    <span
                      className="flex items-center gap-1 text-slate-700 dark:text-slate-300"
                      title={lang === "np" ? "आजको पूर्वानुमान (Open-Meteo)" : "Forecast today (Open-Meteo)"}
                    >
                      <CloudRain className="w-3 h-3 text-blue-500 dark:text-blue-400" />
                      {lang === "np" ? "पूर्वानुमान" : "Fcst"} <b>{d.total24hRain} mm</b>
                    </span>
                    <span
                      className="flex items-center gap-1 text-[#C51D34] dark:text-[#FF4D6D]"
                      title={lang === "np" ? "पछिल्लो २४ घण्टा मापन (DHM)" : "Measured past 24h (DHM gauges)"}
                    >
                      <Gauge className="w-3 h-3" />
                      {lang === "np" ? "मापन" : "Obs"}{" "}
                      <b>{observedRain[d.districtId] ? `${observedRain[d.districtId].max24hMm} mm` : "—"}</b>
                    </span>
                  </div>

                  <div className="flex items-center gap-1 text-[10px] text-slate-500 dark:text-slate-400 tabular-nums">
                    <Mountain className="w-3 h-3 text-cyan-600 dark:text-cyan-400" />
                    <span>{d.elevation}m</span>
                  </div>
                </div>
              </button>
            );
          })
        )}
      </div>
    </div>
  );
}
