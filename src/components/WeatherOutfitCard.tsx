'use client';

import { useEffect, useState } from 'react';
import { CloudSun, Thermometer, RefreshCw } from 'lucide-react';
import {
  CITY_OPTIONS,
  fetchTodayWeather,
  type CityOption,
  type WeatherInfo,
} from '@/lib/weather';

export default function WeatherOutfitCard({
  onWeatherChange,
}: {
  onWeatherChange: (weather: WeatherInfo | null) => void;
}) {
  const [selectedCity, setSelectedCity] = useState<CityOption>(CITY_OPTIONS[0]);
  const [weather, setWeather] = useState<WeatherInfo | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadWeather = async (city: CityOption) => {
    setLoading(true);
    setError(null);
    try {
      const info = await fetchTodayWeather(city);
      setWeather(info);
      onWeatherChange(info);
    } catch {
      setError('天気の取得に失敗しました');
      onWeatherChange(null);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadWeather(selectedCity);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedCity.id]);

  return (
    <div className="rounded-2xl border border-sky-200/80 bg-gradient-to-br from-sky-50/90 to-white p-4 sm:p-5 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-sky-900 font-semibold text-sm">
          <CloudSun className="w-4 h-4 text-sky-600" />
          今日の天気・気温に合わせる
        </div>

        <div className="flex items-center gap-1.5">
          <select
            value={selectedCity.id}
            onChange={(e) => {
              const found = CITY_OPTIONS.find((c) => c.id === e.target.value);
              if (found) setSelectedCity(found);
            }}
            className="text-xs rounded-full border border-sky-200 bg-white px-3 py-1 text-stone-700"
          >
            {CITY_OPTIONS.map((c) => (
              <option key={c.id} value={c.id}>
                {c.label}
              </option>
            ))}
          </select>

          <button
            onClick={() => loadWeather(selectedCity)}
            className="p-1.5 rounded-full border border-sky-200 bg-white text-sky-700 hover:bg-sky-50 transition"
            title="更新"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </div>

      {error && <p className="text-xs text-rose-600">{error}</p>}

      {weather && (
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-baseline gap-3">
            <span className="text-2xl font-bold text-stone-900 flex items-center gap-1">
              <Thermometer className="w-5 h-5 text-sky-600" />
              {weather.currentTemp}°C
            </span>
            <span className="text-xs text-stone-600">
              {weather.summary}（最高 {weather.maxTemp}° / 最低 {weather.minTemp}°）
            </span>
          </div>
          <span className="text-[11px] font-medium px-3 py-1 rounded-full bg-white border border-sky-200 text-sky-800 w-fit">
            おすすめ生地：
            {weather.idealThickness === 'thin'
              ? '薄手'
              : weather.idealThickness === 'mid'
              ? '中間'
              : '厚手'}
          </span>
        </div>
      )}

      {weather && (
        <p className="text-xs text-sky-900/80 leading-relaxed">{weather.advice}</p>
      )}
    </div>
  );
}
