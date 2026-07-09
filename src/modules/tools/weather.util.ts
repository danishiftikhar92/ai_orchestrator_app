export interface WeatherQueryDetails {
  location: string | null;
  forecastHours: 24 | 48 | null;
  mode: 'current' | 'forecast';
}

const WEATHER_KEYWORDS =
  /\b(weather|forecast|temperature|rain|wind|humidity|climate)\b/i;

export function isWeatherQuery(query: string): boolean {
  return WEATHER_KEYWORDS.test(query);
}

export function parseWeatherQuery(query: string): WeatherQueryDetails {
  const normalized = query.trim();
  const lowered = normalized.toLowerCase();

  const forecastHours = lowered.includes('48 hour') || lowered.includes('48-hour')
    ? 48
    : lowered.includes('24 hour') || lowered.includes('24-hour')
      ? 24
      : lowered.includes('tomorrow')
        ? 24
        : null;

  const mode =
    forecastHours !== null || /\bforecast|next\b/i.test(normalized)
      ? 'forecast'
      : 'current';

  const explicitLocation =
    captureLocation(normalized, /\b(?:in|for|at)\s+([a-zA-Z][a-zA-Z\s.'-]+)$/i) ??
    captureLocation(
      normalized,
      /\b(?:in|for|at)\s+([a-zA-Z][a-zA-Z\s.'-]+?)\s+(?:today|tomorrow|now|currently|next\b.*)$/i,
    ) ??
    captureLocation(
      normalized,
      /\b(?:weather|forecast|temperature)\s+(?:in|for)?\s*([a-zA-Z][a-zA-Z\s.'-]+)$/i,
    );

  const location = explicitLocation ?? inferTrailingLocation(normalized);

  return {
    location,
    forecastHours,
    mode,
  };
}

export function weatherCodeToDescription(code: number): string {
  const map: Record<number, string> = {
    0: 'clear sky',
    1: 'mainly clear',
    2: 'partly cloudy',
    3: 'overcast',
    45: 'fog',
    48: 'depositing rime fog',
    51: 'light drizzle',
    53: 'moderate drizzle',
    55: 'dense drizzle',
    56: 'light freezing drizzle',
    57: 'dense freezing drizzle',
    61: 'slight rain',
    63: 'moderate rain',
    65: 'heavy rain',
    66: 'light freezing rain',
    67: 'heavy freezing rain',
    71: 'slight snow fall',
    73: 'moderate snow fall',
    75: 'heavy snow fall',
    77: 'snow grains',
    80: 'slight rain showers',
    81: 'moderate rain showers',
    82: 'violent rain showers',
    85: 'slight snow showers',
    86: 'heavy snow showers',
    95: 'thunderstorm',
    96: 'thunderstorm with slight hail',
    99: 'thunderstorm with heavy hail',
  };

  return map[code] ?? 'unknown conditions';
}

function captureLocation(query: string, pattern: RegExp): string | null {
  const match = query.match(pattern);
  if (!match?.[1]) {
    return null;
  }

  return cleanupLocation(match[1]);
}

function inferTrailingLocation(query: string): string | null {
  if (!isWeatherQuery(query)) {
    return null;
  }

  const stripped = query
    .replace(/\b(weather|forecast|temperature|rain|wind|humidity|climate)\b/gi, '')
    .replace(/\b(next|current|currently|now|today|tomorrow)\b/gi, '')
    .replace(/\b(24|48)\s*-?\s*hours?\b/gi, '')
    .replace(/\b(in|for|at)\b/gi, '')
    .replace(/[?,!]/g, ' ')
    .trim();

  return cleanupLocation(stripped);
}

function cleanupLocation(value: string): string | null {
  const cleaned = value
    .replace(/\b(?:today|tomorrow|now|currently)\b/gi, '')
    .replace(/\bnext\s+(?:24|48)\s*hours?\b/gi, '')
    .replace(/\bforecast\b/gi, '')
    .replace(/\b(?:what|is|the|a|an|please|tell|me|about)\b/gi, '')
    .trim()
    .replace(/\s+/g, ' ');

  return /[a-z]{2,}/i.test(cleaned) ? cleaned : null;
}
