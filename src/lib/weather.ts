import type { ClothingItem } from './calculateMatchScore';

export interface CityOption {
  id: string;
  label: string;
  lat: number;
  lon: number;
}

export const CITY_OPTIONS: CityOption[] = [
  { id: 'osaka', label: '大阪', lat: 34.6937, lon: 135.5023 },
  { id: 'tokyo', label: '東京', lat: 35.6762, lon: 139.6503 },
  { id: 'nagoya', label: '名古屋', lat: 35.1815, lon: 136.9066 },
  { id: 'fukuoka', label: '福岡', lat: 33.5902, lon: 130.4017 },
  { id: 'sapporo', label: '札幌', lat: 43.0618, lon: 141.3545 },
];

export interface WeatherInfo {
  cityLabel: string;
  currentTemp: number;
  maxTemp: number;
  minTemp: number;
  weatherCode: number;
  summary: string;
  idealThickness: ClothingItem['material']['thickness'];
  advice: string;
}

/** Open-Meteo の weather_code を日本語の天気に変換 */
function describeWeatherCode(code: number): string {
  if (code === 0) return '快晴';
  if (code <= 3) return '晴れ・曇り';
  if (code <= 48) return '霧';
  if (code <= 67) return '雨';
  if (code <= 77) return '雪';
  if (code <= 82) return 'にわか雨';
  if (code <= 86) return '雪';
  return '雷雨';
}

/** 今日の天気と気温から、快適に過ごせる生地の厚みを判定 */
function getTempGuidance(maxTemp: number): {
  idealThickness: ClothingItem['material']['thickness'];
  advice: string;
} {
  if (maxTemp >= 25) {
    return {
      idealThickness: 'thin',
      advice: '暑い一日になりそうです。薄手で通気性の良いアイテムが快適です。',
    };
  }
  if (maxTemp >= 18) {
    return {
      idealThickness: 'mid',
      advice: '過ごしやすい気温です。長袖シャツや薄手ニットなど程よい厚みが◎。',
    };
  }
  return {
    idealThickness: 'thick',
    advice: '冷え込みそうです。しっかりした生地やアウターを重ねて防寒しましょう。',
  };
}

export async function fetchTodayWeather(city: CityOption): Promise<WeatherInfo> {
  const url =
    `https://api.open-meteo.com/v1/forecast` +
    `?latitude=${city.lat}&longitude=${city.lon}` +
    `&current=temperature_2m,weather_code` +
    `&daily=temperature_2m_max,temperature_2m_min` +
    `&timezone=Asia%2FTokyo&forecast_days=1`;

  const res = await fetch(url);
  if (!res.ok) throw new Error('天気情報の取得に失敗しました');
  const data = await res.json();

  const currentTemp = Math.round(data.current?.temperature_2m ?? 20);
  const maxTemp = Math.round(data.daily?.temperature_2m_max?.[0] ?? currentTemp);
  const minTemp = Math.round(data.daily?.temperature_2m_min?.[0] ?? currentTemp);
  const weatherCode = Number(data.current?.weather_code ?? 0);

  const { idealThickness, advice } = getTempGuidance(maxTemp);

  return {
    cityLabel: city.label,
    currentTemp,
    maxTemp,
    minTemp,
    weatherCode,
    summary: describeWeatherCode(weatherCode),
    idealThickness,
    advice,
  };
}
