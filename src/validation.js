const CITY_PATTERN = /^[\p{L}\s.'’,-]+$/u;
const HAS_LETTER_PATTERN = /\p{L}/u;

/**
 * Validates City Search inputs before any network fetch is attempted.
 * Rules:
 *  - City must be non-empty after trimming.
 *  - City length must be between 2 and 60 characters.
 *  - City may contain only Unicode letters, spaces, hyphens, apostrophes, periods, and commas,
 *    and must include at least one letter.
 *  - Max stations must be an integer between 1 and 12.
 */
export function validateCityQuery({ city, limit }) {
  const errors = [];
  const invalidFields = [];
  const trimmedCity = typeof city === 'string' ? city.trim() : '';

  if (trimmedCity.length === 0) {
    errors.push('Please enter a city or location name before fetching.');
    invalidFields.push('city-input');
  } else if (trimmedCity.length < 2) {
    errors.push('City name is too short. Enter at least 2 characters.');
    invalidFields.push('city-input');
  } else if (trimmedCity.length > 60) {
    errors.push('City name is too long. Enter 60 characters or fewer.');
    invalidFields.push('city-input');
  } else if (!CITY_PATTERN.test(trimmedCity) || !HAS_LETTER_PATTERN.test(trimmedCity)) {
    errors.push(
      'City name contains invalid characters. Use letters, spaces, hyphens, apostrophes, periods, or commas only.'
    );
    invalidFields.push('city-input');
  }

  const rawLimit = typeof limit === 'string' ? limit.trim() : String(limit ?? '');
  const parsedLimit = Number(rawLimit);
  if (
    rawLimit === '' ||
    !Number.isInteger(parsedLimit) ||
    parsedLimit < 1 ||
    parsedLimit > 12
  ) {
    errors.push('Max stations must be a whole number between 1 and 12.');
    invalidFields.push('limit-input');
  }

  if (errors.length > 0) {
    return { valid: false, errors, invalidFields };
  }

  return {
    valid: true,
    errors: [],
    invalidFields: [],
    data: {
      city: trimmedCity,
      limit: parsedLimit,
    },
  };
}

/**
 * Validates Coordinate Lookup inputs before any network fetch is attempted.
 * Rules:
 *  - Latitude must be a finite number within [-90, 90].
 *  - Longitude must be a finite number within [-180, 180].
 *  - Forecast horizon must be an integer within [1, 14].
 */
export function validateCoordinateQuery({ latitude, longitude, days }) {
  const errors = [];
  const invalidFields = [];

  const rawLat = typeof latitude === 'string' ? latitude.trim() : String(latitude ?? '');
  const rawLon = typeof longitude === 'string' ? longitude.trim() : String(longitude ?? '');
  const rawDays = typeof days === 'string' ? days.trim() : String(days ?? '');

  const parsedLat = Number(rawLat);
  if (rawLat === '' || !Number.isFinite(parsedLat) || parsedLat < -90 || parsedLat > 90) {
    errors.push('Latitude must be a numeric value between -90 and 90.');
    invalidFields.push('lat-input');
  }

  const parsedLon = Number(rawLon);
  if (rawLon === '' || !Number.isFinite(parsedLon) || parsedLon < -180 || parsedLon > 180) {
    errors.push('Longitude must be a numeric value between -180 and 180.');
    invalidFields.push('lon-input');
  }

  const parsedDays = Number(rawDays);
  if (rawDays === '' || !Number.isInteger(parsedDays) || parsedDays < 1 || parsedDays > 14) {
    errors.push('Forecast horizon must be a whole number between 1 and 14 days.');
    invalidFields.push('days-input');
  }

  if (errors.length > 0) {
    return { valid: false, errors, invalidFields };
  }

  return {
    valid: true,
    errors: [],
    invalidFields: [],
    data: {
      latitude: parsedLat,
      longitude: parsedLon,
      days: parsedDays,
    },
  };
}
