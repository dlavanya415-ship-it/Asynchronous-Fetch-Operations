import { ApiError, fetchCoordinateWeather, searchCitiesWithWeather } from './api.js';
import {
  hideStatePanel,
  renderLoadingSkeletons,
  renderStatePanel,
  renderStationCards,
} from './render.js';
import { validateCityQuery, validateCoordinateQuery } from './validation.js';

const state = {
  mode: 'city',
  unit: 'celsius',
  activeController: null,
  userCancelled: false,
  lastQuery: null,
  stations: [],
};

const elements = {
  form: document.getElementById('weather-form'),
  modeCityTab: document.getElementById('mode-city-tab'),
  modeCoordsTab: document.getElementById('mode-coords-tab'),
  cityFields: document.getElementById('city-fields'),
  coordsFields: document.getElementById('coords-fields'),
  cityInput: document.getElementById('city-input'),
  limitInput: document.getElementById('limit-input'),
  latInput: document.getElementById('lat-input'),
  lonInput: document.getElementById('lon-input'),
  daysInput: document.getElementById('days-input'),
  submitBtn: document.getElementById('submit-btn'),
  cancelBtn: document.getElementById('cancel-btn'),
  clearBtn: document.getElementById('clear-btn'),
  unitToggleBtn: document.getElementById('unit-toggle-btn'),
  validationAlert: document.getElementById('validation-alert'),
  statusLive: document.getElementById('status-live'),
  resultsMeta: document.getElementById('results-meta'),
  statePanel: document.getElementById('state-panel'),
  resultsGrid: document.getElementById('results-grid'),
  presetButtons: Array.from(document.querySelectorAll('.preset-btn')),
};

const ALL_INPUTS = [
  elements.cityInput,
  elements.limitInput,
  elements.latInput,
  elements.lonInput,
  elements.daysInput,
];

function setStatusLine(text, variant = 'default') {
  elements.statusLive.textContent = text;
  elements.statusLive.classList.remove('is-loading', 'is-error', 'is-empty');
  if (variant === 'loading') {
    elements.statusLive.classList.add('is-loading');
  } else if (variant === 'error') {
    elements.statusLive.classList.add('is-error');
  } else if (variant === 'empty') {
    elements.statusLive.classList.add('is-empty');
  }
}

function clearValidationErrors() {
  ALL_INPUTS.forEach((input) => {
    input.setAttribute('aria-invalid', 'false');
  });
  elements.validationAlert.classList.add('is-hidden');
  elements.validationAlert.replaceChildren();
}

function showValidationErrors(errors, invalidFields) {
  ALL_INPUTS.forEach((input) => {
    const isInvalid = invalidFields.includes(input.id);
    input.setAttribute('aria-invalid', String(isInvalid));
  });

  const fragment = document.createDocumentFragment();

  const prefix = document.createElement('span');
  prefix.className = 'alert-prefix';
  prefix.textContent = 'Validation Error:';

  const message = document.createElement('span');
  message.textContent = errors.join(' ');

  fragment.append(prefix, message);
  elements.validationAlert.replaceChildren(fragment);
  elements.validationAlert.classList.remove('is-hidden');

  if (invalidFields.length > 0) {
    const firstFailingInput = document.getElementById(invalidFields[0]);
    if (firstFailingInput) {
      firstFailingInput.focus();
    }
  }
}

function setLoadingUi(isLoading, expectedCount = 3) {
  elements.submitBtn.disabled = isLoading;
  elements.cancelBtn.classList.toggle('is-hidden', !isLoading);
  elements.resultsGrid.setAttribute('aria-busy', String(isLoading));

  if (isLoading) {
    hideStatePanel(elements.statePanel);
    renderLoadingSkeletons(elements.resultsGrid, expectedCount);
  }
}

function switchMode(nextMode) {
  state.mode = nextMode;
  const isCity = nextMode === 'city';

  elements.modeCityTab.classList.toggle('is-active', isCity);
  elements.modeCityTab.setAttribute('aria-selected', String(isCity));
  elements.cityFields.classList.toggle('is-hidden', !isCity);

  elements.modeCoordsTab.classList.toggle('is-active', !isCity);
  elements.modeCoordsTab.setAttribute('aria-selected', String(!isCity));
  elements.coordsFields.classList.toggle('is-hidden', isCity);

  clearValidationErrors();
}

function abortActiveRequest({ byUser = false } = {}) {
  if (state.activeController) {
    state.userCancelled = byUser;
    state.activeController.abort();
    state.activeController = null;
  }
}

async function executeWeatherQuery(query) {
  // Cancel any in-flight request before issuing a new fetch()
  abortActiveRequest({ byUser: false });

  const controller = new AbortController();
  state.activeController = controller;
  state.userCancelled = false;
  state.lastQuery = query;

  const expectedSkeletons = query.mode === 'city' ? Math.min(query.limit, 6) : 1;
  setLoadingUi(true, expectedSkeletons);
  elements.resultsMeta.textContent = '';

  const queryLabel =
    query.mode === 'city'
      ? `Fetching weather for "${query.city}"...`
      : `Fetching weather for ${query.latitude.toFixed(2)}, ${query.longitude.toFixed(2)}...`;
  setStatusLine(queryLabel, 'loading');

  const startMs = performance.now();

  try {
    const stations =
      query.mode === 'city'
        ? await searchCitiesWithWeather({
            city: query.city,
            limit: query.limit,
            unit: state.unit,
            signal: controller.signal,
          })
        : await fetchCoordinateWeather({
            latitude: query.latitude,
            longitude: query.longitude,
            days: query.days,
            unit: state.unit,
            signal: controller.signal,
          });

    if (state.activeController !== controller) {
      return;
    }

    state.activeController = null;
    state.stations = stations;
    setLoadingUi(false);

    const elapsedMs = Math.round(performance.now() - startMs);
    const unitCode = state.unit === 'fahrenheit' ? '°F' : '°C';
    const stationWord = stations.length === 1 ? 'station' : 'stations';

    setStatusLine(`Loaded ${stations.length} ${stationWord} in ${unitCode}.`);
    elements.resultsMeta.textContent = `${stations.length} ${stationWord} · ${elapsedMs} ms`;
    renderStationCards(elements.resultsGrid, stations, state.unit);
  } catch (error) {
    if (error && error.name === 'AbortError') {
      if (state.userCancelled && state.activeController === null) {
        setLoadingUi(false);
        elements.resultsGrid.replaceChildren();
        elements.resultsMeta.textContent = 'Cancelled';
        setStatusLine('Request cancelled by user.', 'empty');
        renderStatePanel(elements.statePanel, {
          variant: 'empty',
          title: 'Request Cancelled',
          message: 'The active weather fetch was aborted via AbortController before completion.',
          actionLabel: 'Retry Last Query',
          onAction: () => {
            if (state.lastQuery) {
              executeWeatherQuery(state.lastQuery);
            }
          },
        });
      }
      return;
    }

    if (state.activeController !== controller) {
      return;
    }

    state.activeController = null;
    state.stations = [];
    setLoadingUi(false);
    elements.resultsGrid.replaceChildren();

    if (error instanceof ApiError && error.kind === 'not_found') {
      elements.resultsMeta.textContent = 'HTTP 404 · 0 results';
      setStatusLine('No matching weather stations found.', 'empty');
      renderStatePanel(elements.statePanel, {
        variant: 'empty',
        title: 'No Results Found (404)',
        message: error.message,
        actionLabel: 'Load Zurich Sample',
        onAction: () => {
          switchMode('city');
          elements.cityInput.value = 'Zurich';
          elements.limitInput.value = '6';
          clearValidationErrors();
          executeWeatherQuery({ mode: 'city', city: 'Zurich', limit: 6 });
        },
      });
      return;
    }

    const message =
      error instanceof Error
        ? error.message
        : 'An unexpected error occurred while fetching weather telemetry.';

    elements.resultsMeta.textContent = 'Fetch error';
    setStatusLine('Unable to load weather telemetry.', 'error');
    renderStatePanel(elements.statePanel, {
      variant: 'error',
      title: 'Network or API Error',
      message,
      actionLabel: 'Retry Request',
      onAction: () => {
        if (state.lastQuery) {
          executeWeatherQuery(state.lastQuery);
        }
      },
    });
  }
}

function handleFormSubmit(event) {
  event.preventDefault();
  clearValidationErrors();

  if (state.mode === 'city') {
    const result = validateCityQuery({
      city: elements.cityInput.value,
      limit: elements.limitInput.value,
    });

    if (!result.valid) {
      showValidationErrors(result.errors, result.invalidFields);
      setStatusLine('Validation failed. Fix highlighted fields before fetching.', 'error');
      return;
    }

    executeWeatherQuery({
      mode: 'city',
      city: result.data.city,
      limit: result.data.limit,
    });
    return;
  }

  const result = validateCoordinateQuery({
    latitude: elements.latInput.value,
    longitude: elements.lonInput.value,
    days: elements.daysInput.value,
  });

  if (!result.valid) {
    showValidationErrors(result.errors, result.invalidFields);
    setStatusLine('Validation failed. Fix highlighted fields before fetching.', 'error');
    return;
  }

  executeWeatherQuery({
    mode: 'coords',
    latitude: result.data.latitude,
    longitude: result.data.longitude,
    days: result.data.days,
  });
}

function handleClear() {
  abortActiveRequest({ byUser: false });
  setLoadingUi(false);
  clearValidationErrors();
  hideStatePanel(elements.statePanel);
  elements.resultsGrid.replaceChildren();
  elements.resultsMeta.textContent = '';

  elements.cityInput.value = '';
  elements.limitInput.value = '6';
  elements.latInput.value = '';
  elements.lonInput.value = '';
  elements.daysInput.value = '5';

  state.lastQuery = null;
  state.stations = [];
  setStatusLine('Search cleared. Enter a city or coordinates to fetch weather.');
}

function handleUnitToggle() {
  state.unit = state.unit === 'celsius' ? 'fahrenheit' : 'celsius';
  const isFahrenheit = state.unit === 'fahrenheit';

  elements.unitToggleBtn.setAttribute('aria-pressed', String(isFahrenheit));
  elements.unitToggleBtn.textContent = isFahrenheit ? 'Switch to °C' : 'Switch to °F';

  if (state.lastQuery) {
    executeWeatherQuery(state.lastQuery);
  }
}

function bindEvents() {
  elements.form.addEventListener('submit', handleFormSubmit);

  elements.modeCityTab.addEventListener('click', () => switchMode('city'));
  elements.modeCoordsTab.addEventListener('click', () => switchMode('coords'));

  elements.modeCityTab.addEventListener('keydown', (event) => {
    if (event.key === 'ArrowRight') {
      switchMode('coords');
      elements.modeCoordsTab.focus();
    }
  });

  elements.modeCoordsTab.addEventListener('keydown', (event) => {
    if (event.key === 'ArrowLeft') {
      switchMode('city');
      elements.modeCityTab.focus();
    }
  });

  elements.cancelBtn.addEventListener('click', () => {
    abortActiveRequest({ byUser: true });
  });

  elements.clearBtn.addEventListener('click', handleClear);
  elements.unitToggleBtn.addEventListener('click', handleUnitToggle);

  ALL_INPUTS.forEach((input) => {
    input.addEventListener('input', () => {
      if (input.getAttribute('aria-invalid') === 'true') {
        input.setAttribute('aria-invalid', 'false');
      }
      if (!elements.validationAlert.classList.contains('is-hidden')) {
        elements.validationAlert.classList.add('is-hidden');
      }
    });
  });

  elements.presetButtons.forEach((button) => {
    button.addEventListener('click', () => {
      clearValidationErrors();
      const presetCity = button.dataset.presetCity;
      if (presetCity) {
        switchMode('city');
        elements.cityInput.value = presetCity;
        elements.limitInput.value = '6';
        executeWeatherQuery({ mode: 'city', city: presetCity, limit: 6 });
        return;
      }

      const presetLat = Number(button.dataset.presetLat);
      const presetLon = Number(button.dataset.presetLon);
      if (Number.isFinite(presetLat) && Number.isFinite(presetLon)) {
        switchMode('coords');
        elements.latInput.value = String(presetLat);
        elements.lonInput.value = String(presetLon);
        elements.daysInput.value = '7';
        executeWeatherQuery({
          mode: 'coords',
          latitude: presetLat,
          longitude: presetLon,
          days: 7,
        });
      }
    });
  });
}

function init() {
  bindEvents();
  elements.cityInput.value = 'Zurich';
  elements.limitInput.value = '6';
  executeWeatherQuery({ mode: 'city', city: 'Zurich', limit: 6 });
}

init();
