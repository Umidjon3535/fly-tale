/** Open-Meteo — bepul, kalitsiz, CORS ochiq. https://open-meteo.com */
const API = 'https://api.open-meteo.com/v1/forecast';
const TTL = 30 * 60 * 1000;
const PREFIX = 'tg:wx:';

export interface Weather {
  /** IANA vaqt zonasi, masalan "Asia/Samarkand" — mahalliy vaqtni ko'rsatish uchun */
  timezone: string;
  current: { temp: number; code: number; isDay: boolean };
  daily: { date: string; code: number; max: number; min: number }[];
}

interface ApiResponse {
  timezone: string;
  current: { temperature_2m: number; weather_code: number; is_day: number };
  daily: { time: string[]; weather_code: number[]; temperature_2m_max: number[]; temperature_2m_min: number[] };
}

const mem = new Map<string, Promise<Weather | null>>();

export function fetchWeather(lat: number, lng: number): Promise<Weather | null> {
  const key = `${lat.toFixed(2)},${lng.toFixed(2)}`;
  const hit = mem.get(key);
  if (hit) return hit;
  const promise = (async () => {
    try {
      const cached = JSON.parse(sessionStorage.getItem(PREFIX + key) ?? 'null') as { at: number; w: Weather } | null;
      if (cached && Date.now() - cached.at < TTL) return cached.w;
    } catch {
      /* buzilgan kesh */
    }
    const params = new URLSearchParams({
      latitude: String(lat),
      longitude: String(lng),
      current: 'temperature_2m,weather_code,is_day',
      daily: 'weather_code,temperature_2m_max,temperature_2m_min',
      timezone: 'auto',
      forecast_days: '3',
    });
    try {
      const res = await fetch(`${API}?${params}`);
      if (!res.ok) return null;
      const d = (await res.json()) as ApiResponse;
      const w: Weather = {
        timezone: d.timezone,
        current: { temp: d.current.temperature_2m, code: d.current.weather_code, isDay: d.current.is_day === 1 },
        daily: d.daily.time.map((date, i) => ({ date, code: d.daily.weather_code[i], max: d.daily.temperature_2m_max[i], min: d.daily.temperature_2m_min[i] })),
      };
      try {
        sessionStorage.setItem(PREFIX + key, JSON.stringify({ at: Date.now(), w }));
      } catch {
        /* to'lgan */
      }
      return w;
    } catch {
      mem.delete(key);
      return null;
    }
  })();
  mem.set(key, promise);
  return promise;
}

export type WeatherKind = 'clear' | 'partly' | 'cloudy' | 'fog' | 'drizzle' | 'rain' | 'snow' | 'storm';

/** WMO ob-havo kodlarini guruhlarga ajratish */
export function weatherKind(code: number): WeatherKind {
  if (code === 0) return 'clear';
  if (code <= 2) return 'partly';
  if (code === 3) return 'cloudy';
  if (code === 45 || code === 48) return 'fog';
  if (code >= 51 && code <= 57) return 'drizzle';
  if ((code >= 61 && code <= 67) || (code >= 80 && code <= 82)) return 'rain';
  if ((code >= 71 && code <= 77) || code === 85 || code === 86) return 'snow';
  if (code >= 95) return 'storm';
  return 'cloudy';
}

export function weatherEmoji(kind: WeatherKind, isDay = true): string {
  switch (kind) {
    case 'clear':
      return isDay ? '☀️' : '🌙';
    case 'partly':
      return isDay ? '⛅' : '☁️';
    case 'cloudy':
      return '☁️';
    case 'fog':
      return '🌫️';
    case 'drizzle':
      return '🌦️';
    case 'rain':
      return '🌧️';
    case 'snow':
      return '❄️';
    case 'storm':
      return '⛈️';
  }
}
