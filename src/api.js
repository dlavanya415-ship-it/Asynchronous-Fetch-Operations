const CHARACTER_API_ENDPOINT = 'https://rickandmortyapi.com/api/character';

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

function extractPageNumber(urlString) {
  if (!urlString) return null;
  try {
    const parsed = new URL(urlString);
    const pageVal = Number(parsed.searchParams.get('page'));
    return Number.isInteger(pageVal) && pageVal > 0 ? pageVal : null;
  } catch {
    return null;
  }
}

function normalizeStatusLabel(rawStatus) {
  const lowered = typeof rawStatus === 'string' ? rawStatus.trim().toLowerCase() : '';
  if (lowered === 'alive') return 'Alive';
  if (lowered === 'dead') return 'Dead';
  return 'Unknown';
}

/**
 * Fetches character records exclusively from https://rickandmortyapi.com/api/character
 * using async/await and AbortController signal support.
 */
export async function fetchCharacters({ name = '', status = '', page = 1, signal }) {
  const params = new URLSearchParams();
  if (name) {
    params.set('name', name);
  }
  if (status) {
    params.set('status', status);
  }
  if (page > 1) {
    params.set('page', String(page));
  }

  const queryString = params.toString();
  const requestUrl = queryString
    ? `${CHARACTER_API_ENDPOINT}?${queryString}`
    : CHARACTER_API_ENDPOINT;

  let response;
  try {
    response = await fetch(requestUrl, {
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
      'Unable to reach the Rick and Morty API. Check your internet connection and try again.',
      'network_error',
      null
    );
  }

  if (response.status === 404) {
    throw new ApiError(
      'No characters matched your search filters (HTTP 404). Try another name or clear the status filter.',
      'not_found',
      404
    );
  }

  if (!response.ok) {
    let detail = `The Rick and Morty API responded with HTTP ${response.status}.`;
    try {
      const payload = await response.json();
      if (payload && typeof payload.error === 'string' && payload.error.trim()) {
        detail = `API error (${response.status}): ${payload.error}`;
      }
    } catch {
      // Ignore non-JSON error payloads
    }
    throw new ApiError(detail, 'http_error', response.status);
  }

  let data;
  try {
    data = await response.json();
  } catch {
    throw new ApiError(
      'Received an invalid JSON response from the Rick and Morty API.',
      'http_error',
      response.status
    );
  }

  if (!data || !Array.isArray(data.results) || data.results.length === 0) {
    throw new ApiError(
      'No character records were returned by the API.',
      'not_found',
      404
    );
  }

  const info = data.info || {};

  return {
    info: {
      count: Number(info.count) || data.results.length,
      pages: Number(info.pages) || 1,
      nextPage: extractPageNumber(info.next),
      prevPage: extractPageNumber(info.prev),
    },
    results: data.results.map((item) => ({
      id: item.id,
      name: item.name || 'Unnamed Character',
      status: normalizeStatusLabel(item.status),
      species: item.species || 'Unknown',
      originName: (item.origin && item.origin.name) || 'Unknown',
      image: item.image || '',
    })),
  };
}
