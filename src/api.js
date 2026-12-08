const GEOCODING_ENDPOINT = 'https://geocoding-api.open-meteo.com/v1/search';
const FORECAST_ENDPOINT = 'https://api.open-meteo.com/v1/forecast';

export class ApiError extends Error {
  /**
   * @param {string} message
   * @param {'not_found' | 'http_error' | 'network_error'} kind
   * @param {number | null} status
   */
  constructor(message, kind, status = null) {
    super(message);
    this.name = 'ApiError';
    this.kind = kind;
    this.status = status;
  }
}

/**
 * Maps WMO Weather Interpretation Codes to readable labels and glyph categories.
 * @param {number} code
 */
export function describeWeatherCode(code) {
  if (code === 0) return { label: 'Clear sky', iconType: 'sun' };
  if (code === 1 || code === 2) return { label: 'Partly cloudy', iconType: 'partly' };
  if (code === 3) return { label: 'Overcast', iconType: 'cloud' };
  if (code === 45 || code === 48) return { label: 'Fog', iconType: 'fog' };
  if (code >= 51 && code <= 57) return { label: 'Drizzle', iconType: 'rain' };
  if (code >= 61 && code <= 67) return { label: 'Rain', iconType: 'rain' };
  if (code >= 71 && code <= 77) return { label: 'Snow', iconType: 'snow' };
  if (code >= 80 && code <= 82) return { label: 'Rain showers', iconType: 'rain' };
  if (code === 85 || code === 86) return { label: 'Snow showers', iconType: 'snow' };
  if (code >= 95 && code <= 99) return { label: 'Thunderstorm', iconType: 'storm' };
  return { label: 'Variable conditions', iconType: 'cloud' };
}

/**
 * Shared fetch wrapper with AbortController support and HTTP / network error normalization.
 * @param {string} url
 * @param {AbortSignal} signal
 */
async function fetchJson(url, signal) {
  let response;
  try {
    response = await fetch(url, {
      method: 'GET',
      signal,
      headers: {
        Accept: 'application/json',
      },
    });
  } catch (error) {
    if (error && error.name === 'AbortError') {
      throw error;
    }
    throw new ApiError(
      'Unable to reach the Open-Meteo service. Check your network connection and retry.',
      'network_error',
      null
    );
  }

  if (response.status === 404) {
    throw new ApiError(
      'The requested weather resource returned HTTP 404 (Not Found).',
      'not_found',
      404
    );
  }

  if (!response.ok) {
    let detail = `API responded with HTTP ${response.status}.`;
    try {
      const errorBody = await response.json();
      if (errorBody && typeof errorBody.reason === 'string' && errorBody.reason.trim()) {
        detail = `API error (${response.status}): ${errorBody.reason}`;
      }
    } catch {
      // Ignore JSON parsing failure on non-JSON error payloads
    }
    throw new ApiError(detail, 'http_error', response.status);
  }

  try {
    return await response.json();
  } catch {
    throw new ApiError(
      'Received a malformed response from the weather API.',
      'http_error',
      response.status
    );
  }
}

function buildForecastUrl({ latitudes, longitudes, days, unit }) {
  const params = new URLSearchParams({
    latitude: latitudes.join(','),
    longitude: longitudes.join(','),
    current:
      'temperature_2m,relative_humidity_2m,apparent_temperature,precipitation,weather_code,wind_speed_10m',
    daily: 'weather_code,temperature_2m_max,temperature_2m_min',
    forecast_days: String(days),
    temperature_unit: unit,
    wind_speed_unit: 'kmh',
    timezone: 'auto',
  });

  return `${FORECAST_ENDPOINT}?${params.toString()}`;
}

function normalizeDailyForecast(daily) {
  if (!daily || !Array.isArray(daily.time)) {
    return [];
  }

  return daily.time.map((dateStr, idx) => ({
    date: dateStr,
    code: Array.isArray(daily.weather_code) ? Number(daily.weather_code[idx]) : 3,
    maxTemp: Array.isArray(daily.temperature_2m_max)
      ? Number(daily.temperature_2m_max[idx])
      : null,
    minTemp: Array.isArray(daily.temperature_2m_min)
      ? Number(daily.temperature_2m_min[idx])
      : null,
  }));
}

function normalizeStationRecord(geo, forecast) {
  const current = forecast && forecast.current ? forecast.current : {};
  const elevationValue =
    geo && typeof geo.elevation === 'number'
      ? geo.elevation
      : forecast && typeof forecast.elevation === 'number'
        ? forecast.elevation
        : null;

  return {
    id: geo.id,
    name: geo.name,
    country: geo.country || '',
    admin1: geo.admin1 || '',
    latitude: Number(geo.latitude),
    longitude: Number(geo.longitude),
    elevation: elevationValue,
    timezone: (forecast && forecast.timezone) || geo.timezone || 'UTC',
    current: {
      temperature: Number(current.temperature_2m),
      apparentTemperature: Number(current.apparent_temperature),
      humidity: Number(current.relative_humidity_2m),
      windSpeed: Number(current.wind_speed_10m),
      precipitation: Number(current.precipitation),
      weatherCode: Number(current.weather_code),
      time: current.time || '',
    },
    daily: normalizeDailyForecast(forecast ? forecast.daily : null),
  };
}

/**
 * Fetches matching cities via Open-Meteo Geocoding, then retrieves live weather in a single batch call.
 */
export async function searchCitiesWithWeather({ city, limit, unit, signal }) {
  const geoParams = new URLSearchParams({
    name: city,
    count: String(limit),
    language: 'en',
    format: 'json',
  });

  const geoData = await fetchJson(`${GEOCODING_ENDPOINT}?${geoParams.toString()}`, signal);

  if (!geoData || !Array.isArray(geoData.results) || geoData.results.length === 0) {
    throw new ApiError(
      `No meteorological locations matched "${city}". Try a broader city name or another spelling.`,
      'not_found',
      404
    );
  }

  const locations = geoData.results;
  const latitudes = locations.map((loc) => loc.latitude);
  const longitudes = locations.map((loc) => loc.longitude);

  const forecastUrl = buildForecastUrl({
    latitudes,
    longitudes,
    days: 5,
    unit,
  });

  const forecastData = await fetchJson(forecastUrl, signal);
  const forecastList = Array.isArray(forecastData) ? forecastData : [forecastData];

  return locations.map((loc, index) => {
    const forecast = forecastList[index] || forecastList[0];
    return normalizeStationRecord(
      {
        id: String(loc.id ?? `${loc.latitude},${loc.longitude}`),
        name: loc.name,
        country: loc.country || loc.country_code || '',
        admin1: loc.admin1 || '',
        latitude: loc.latitude,
        longitude: loc.longitude,
        elevation: loc.elevation,
        timezone: loc.timezone,
      },
      forecast
    );
  });
}

/**
 * Fetches live weather and daily outlook for explicit geographic coordinates.
 */
export async function fetchCoordinateWeather({ latitude, longitude, days, unit, signal }) {
  const forecastUrl = buildForecastUrl({
    latitudes: [latitude],
    longitudes: [longitude],
    days,
    unit,
  });

  const forecastData = await fetchJson(forecastUrl, signal);
  const forecast = Array.isArray(forecastData) ? forecastData[0] : forecastData;

  if (!forecast || !forecast.current) {
    throw new ApiError(
      'No forecast telemetry was returned for the supplied coordinates.',
      'not_found',
      404
    );
  }

  const latLabel = `${Math.abs(latitude).toFixed(2)}°${latitude >= 0 ? 'N' : 'S'}`;
  const lonLabel = `${Math.abs(longitude).toFixed(2)}°${longitude >= 0 ? 'E' : 'W'}`;

  return [
    normalizeStationRecord(
      {
        id: `coord-${latitude}-${longitude}`,
        name: `Point ${latLabel}, ${lonLabel}`,
        country: 'Coordinate Station',
        admin1: forecast.timezone || '',
        latitude,
        longitude,
        elevation: forecast.elevation,
        timezone: forecast.timezone,
      },
      forecast
    ),
  ];
}
