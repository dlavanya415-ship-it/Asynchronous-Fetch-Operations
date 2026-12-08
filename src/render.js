import { describeWeatherCode } from './api.js';

const SVG_NS = 'http://www.w3.org/2000/svg';

function createSvgElement(tag, attrs = {}) {
  const el = document.createElementNS(SVG_NS, tag);
  for (const [key, value] of Object.entries(attrs)) {
    el.setAttribute(key, String(value));
  }
  return el;
}

/**
 * Builds crisp inline SVG weather glyphs strictly via DOM APIs (zero innerHTML).
 * @param {'sun' | 'partly' | 'cloud' | 'fog' | 'rain' | 'snow' | 'storm'} iconType
 */
function createWeatherGlyph(iconType) {
  const svg = createSvgElement('svg', {
    viewBox: '0 0 24 24',
    fill: 'none',
    stroke: 'currentColor',
    'stroke-width': '1.75',
    'stroke-linecap': 'round',
    'stroke-linejoin': 'round',
    class: 'weather-glyph',
    'aria-hidden': 'true',
  });

  if (iconType === 'sun') {
    svg.appendChild(createSvgElement('circle', { cx: '12', cy: '12', r: '4' }));
    const rays = [
      ['12', '2', '12', '4'],
      ['12', '20', '12', '22'],
      ['4.93', '4.93', '6.34', '6.34'],
      ['17.66', '17.66', '19.07', '19.07'],
      ['2', '12', '4', '12'],
      ['20', '12', '22', '12'],
      ['4.93', '19.07', '6.34', '17.66'],
      ['17.66', '6.34', '19.07', '4.93'],
    ];
    for (const [x1, y1, x2, y2] of rays) {
      svg.appendChild(createSvgElement('line', { x1, y1, x2, y2 }));
    }
    return svg;
  }

  if (iconType === 'partly') {
    svg.appendChild(createSvgElement('path', { d: 'M12 3v1.5M5.6 5.6l1.1 1.1M3 12h1.5' }));
    svg.appendChild(createSvgElement('path', { d: 'M8.5 11a3.5 3.5 0 0 1 5.8-2.6' }));
    svg.appendChild(
      createSvgElement('path', {
        d: 'M8 19h9.5a3.5 3.5 0 0 0 .4-6.98A4.5 4.5 0 0 0 9.2 11 3.5 3.5 0 0 0 8 19Z',
      })
    );
    return svg;
  }

  if (iconType === 'fog') {
    svg.appendChild(
      createSvgElement('path', {
        d: 'M6.5 13h11a3.5 3.5 0 0 0 .4-6.98A4.5 4.5 0 0 0 9.2 5 3.5 3.5 0 0 0 6.5 13Z',
      })
    );
    svg.appendChild(createSvgElement('line', { x1: '4', y1: '16.5', x2: '20', y2: '16.5' }));
    svg.appendChild(createSvgElement('line', { x1: '6', y1: '20', x2: '18', y2: '20' }));
    return svg;
  }

  if (iconType === 'rain') {
    svg.appendChild(
      createSvgElement('path', {
        d: 'M6.5 14h11a3.5 3.5 0 0 0 .4-6.98A4.5 4.5 0 0 0 9.2 6 3.5 3.5 0 0 0 6.5 14Z',
      })
    );
    svg.appendChild(createSvgElement('line', { x1: '8', y1: '17', x2: '7', y2: '21' }));
    svg.appendChild(createSvgElement('line', { x1: '12.5', y1: '17', x2: '11.5', y2: '21' }));
    svg.appendChild(createSvgElement('line', { x1: '17', y1: '17', x2: '16', y2: '21' }));
    return svg;
  }

  if (iconType === 'snow') {
    svg.appendChild(
      createSvgElement('path', {
        d: 'M6.5 14h11a3.5 3.5 0 0 0 .4-6.98A4.5 4.5 0 0 0 9.2 6 3.5 3.5 0 0 0 6.5 14Z',
      })
    );
    svg.appendChild(createSvgElement('circle', { cx: '8', cy: '18.5', r: '0.8' }));
    svg.appendChild(createSvgElement('circle', { cx: '12', cy: '20', r: '0.8' }));
    svg.appendChild(createSvgElement('circle', { cx: '16', cy: '18.5', r: '0.8' }));
    return svg;
  }

  if (iconType === 'storm') {
    svg.appendChild(
      createSvgElement('path', {
        d: 'M6.5 13.5h11a3.5 3.5 0 0 0 .4-6.98A4.5 4.5 0 0 0 9.2 5.5 3.5 3.5 0 0 0 6.5 13.5Z',
      })
    );
    svg.appendChild(createSvgElement('polyline', { points: '13 13.5 10 18 13.5 18 11 22' }));
    return svg;
  }

  svg.appendChild(
    createSvgElement('path', {
      d: 'M6.5 17h11a3.5 3.5 0 0 0 .4-6.98A4.5 4.5 0 0 0 9.2 9 3.5 3.5 0 0 0 6.5 17Z',
    })
  );
  return svg;
}

function formatCoordinatePair(lat, lon) {
  const latStr = `${Math.abs(lat).toFixed(2)}°${lat >= 0 ? 'N' : 'S'}`;
  const lonStr = `${Math.abs(lon).toFixed(2)}°${lon >= 0 ? 'E' : 'W'}`;
  return `${latStr}, ${lonStr}`;
}

function formatDayLabel(isoDate) {
  const parsed = new Date(`${isoDate}T00:00:00Z`);
  if (Number.isNaN(parsed.getTime())) {
    return isoDate;
  }
  return parsed.toLocaleDateString('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    timeZone: 'UTC',
  });
}

function createMetricItem(label, valueText) {
  const wrapper = document.createElement('div');
  wrapper.className = 'metric-item';

  const term = document.createElement('dt');
  term.className = 'metric-term';
  term.textContent = label;

  const val = document.createElement('dd');
  val.className = 'metric-val';
  val.textContent = valueText;

  wrapper.append(term, val);
  return wrapper;
}

/**
 * Renders meteorological station cards into a responsive CSS Grid using DocumentFragment.
 * @param {HTMLElement} container
 * @param {Array} stations
 * @param {'celsius' | 'fahrenheit'} unit
 */
export function renderStationCards(container, stations, unit) {
  const fragment = document.createDocumentFragment();
  const unitSymbol = unit === 'fahrenheit' ? '°F' : '°C';

  stations.forEach((station, index) => {
    const card = document.createElement('article');
    card.className = 'station-card';

    const condition = describeWeatherCode(station.current.weatherCode);

    // Top identity row
    const cardTop = document.createElement('div');
    cardTop.className = 'card-top';

    const identity = document.createElement('div');
    identity.className = 'card-identity';

    const title = document.createElement('h3');
    title.className = 'card-title';
    title.textContent = station.name;

    const metaParts = [];
    if (station.admin1 && station.admin1 !== station.name) {
      metaParts.push(station.admin1);
    }
    if (station.country) {
      metaParts.push(station.country);
    }
    metaParts.push(formatCoordinatePair(station.latitude, station.longitude));
    if (typeof station.elevation === 'number' && Number.isFinite(station.elevation)) {
      metaParts.push(`${Math.round(station.elevation)} m`);
    }

    const meta = document.createElement('p');
    meta.className = 'card-meta';
    meta.textContent = metaParts.join(' · ');

    identity.append(title, meta);
    cardTop.append(identity, createWeatherGlyph(condition.iconType));

    // Current temperature & condition row
    const readingRow = document.createElement('div');
    readingRow.className = 'card-reading-row';

    const tempDisplay = document.createElement('div');
    tempDisplay.className = 'temp-display';

    const tempVal = document.createElement('span');
    tempVal.className = 'temp-value';
    tempVal.textContent = Number.isFinite(station.current.temperature)
      ? station.current.temperature.toFixed(1)
      : '--';

    const tempUnit = document.createElement('span');
    tempUnit.className = 'temp-unit';
    tempUnit.textContent = unitSymbol;

    tempDisplay.append(tempVal, tempUnit);

    const condLabel = document.createElement('p');
    condLabel.className = 'condition-label';
    condLabel.textContent = condition.label;

    readingRow.append(tempDisplay, condLabel);

    // Telemetry metrics grid
    const metricsList = document.createElement('dl');
    metricsList.className = 'metrics-list';

    const feelsLike = Number.isFinite(station.current.apparentTemperature)
      ? `${station.current.apparentTemperature.toFixed(1)} ${unitSymbol}`
      : '--';
    const humidity = Number.isFinite(station.current.humidity)
      ? `${Math.round(station.current.humidity)}%`
      : '--';
    const wind = Number.isFinite(station.current.windSpeed)
      ? `${station.current.windSpeed.toFixed(1)} km/h`
      : '--';
    const precip = Number.isFinite(station.current.precipitation)
      ? `${station.current.precipitation.toFixed(1)} mm`
      : '--';

    metricsList.append(
      createMetricItem('Feels like', feelsLike),
      createMetricItem('Humidity', humidity),
      createMetricItem('Wind speed', wind),
      createMetricItem('Precipitation', precip)
    );

    card.append(cardTop, readingRow, metricsList);

    // Multi-day forecast disclosure
    if (Array.isArray(station.daily) && station.daily.length > 0) {
      const listId = `forecast-list-${index}`;
      const toggleBtn = document.createElement('button');
      toggleBtn.type = 'button';
      toggleBtn.className = 'forecast-toggle';
      toggleBtn.setAttribute('aria-expanded', 'false');
      toggleBtn.setAttribute('aria-controls', listId);

      const toggleLabel = document.createElement('span');
      toggleLabel.textContent = `${station.daily.length}-Day Daily Outlook`;

      const toggleStateText = document.createElement('span');
      toggleStateText.textContent = 'Show';

      toggleBtn.append(toggleLabel, toggleStateText);

      const forecastList = document.createElement('ul');
      forecastList.id = listId;
      forecastList.className = 'forecast-list is-hidden';

      station.daily.forEach((day) => {
        const row = document.createElement('li');
        row.className = 'forecast-row';

        const dateEl = document.createElement('span');
        dateEl.className = 'forecast-date';
        dateEl.textContent = formatDayLabel(day.date);

        const dayCondition = describeWeatherCode(day.code);
        const condEl = document.createElement('span');
        condEl.className = 'forecast-cond';
        condEl.textContent = dayCondition.label;

        const rangeEl = document.createElement('span');
        rangeEl.className = 'forecast-range';
        const minStr = Number.isFinite(day.minTemp) ? Math.round(day.minTemp) : '--';
        const maxStr = Number.isFinite(day.maxTemp) ? Math.round(day.maxTemp) : '--';
        rangeEl.textContent = `${minStr}° / ${maxStr}${unitSymbol}`;

        row.append(dateEl, condEl, rangeEl);
        forecastList.appendChild(row);
      });

      toggleBtn.addEventListener('click', () => {
        const expanded = toggleBtn.getAttribute('aria-expanded') === 'true';
        const nextExpanded = !expanded;
        toggleBtn.setAttribute('aria-expanded', String(nextExpanded));
        toggleStateText.textContent = nextExpanded ? 'Hide' : 'Show';
        forecastList.classList.toggle('is-hidden', !nextExpanded);
      });

      card.append(toggleBtn, forecastList);
    }

    fragment.appendChild(card);
  });

  container.replaceChildren(fragment);
}

/**
 * Renders loading skeleton placeholders safely via DocumentFragment.
 * @param {HTMLElement} container
 * @param {number} count
 */
export function renderLoadingSkeletons(container, count = 3) {
  const fragment = document.createDocumentFragment();
  const safeCount = Math.max(1, Math.min(6, count));

  for (let i = 0; i < safeCount; i += 1) {
    const card = document.createElement('div');
    card.className = 'skeleton-card';
    card.setAttribute('aria-hidden', 'true');

    const titleLine = document.createElement('div');
    titleLine.className = 'skeleton-line is-title';

    const subtitleLine = document.createElement('div');
    subtitleLine.className = 'skeleton-line is-subtitle';

    const metricLine = document.createElement('div');
    metricLine.className = 'skeleton-line is-metric';

    card.append(titleLine, subtitleLine, metricLine);
    fragment.appendChild(card);
  }

  container.replaceChildren(fragment);
}

/**
 * Renders empty (404), network/API error, or cancelled state inside the state panel.
 */
export function renderStatePanel(panel, { variant, title, message, actionLabel, onAction }) {
  panel.classList.remove('is-hidden', 'is-error', 'is-empty');
  if (variant === 'error') {
    panel.classList.add('is-error');
  } else if (variant === 'empty') {
    panel.classList.add('is-empty');
  }

  const fragment = document.createDocumentFragment();

  const heading = document.createElement('h3');
  heading.className = 'state-title';
  heading.textContent = title;

  const body = document.createElement('p');
  body.className = 'state-message';
  body.textContent = message;

  fragment.append(heading, body);

  if (actionLabel && typeof onAction === 'function') {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'btn btn-ghost';
    btn.textContent = actionLabel;
    btn.addEventListener('click', onAction);
    fragment.appendChild(btn);
  }

  panel.replaceChildren(fragment);
}

export function hideStatePanel(panel) {
  panel.classList.add('is-hidden');
  panel.classList.remove('is-error', 'is-empty');
  panel.replaceChildren();
}
