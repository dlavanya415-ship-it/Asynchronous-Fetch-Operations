import { ApiError, fetchCharacters } from './api.js';
import {
  hideStatePanel,
  renderCharacterCards,
  renderLoadingSkeletons,
  renderStatePanel,
} from './render.js';
import { validateCharacterQuery } from './validation.js';

const state = {
  activeController: null,
  userCancelled: false,
  lastQuery: { name: '', status: '', page: 1 },
  pagination: {
    currentPage: 1,
    totalPages: 1,
    prevPage: null,
    nextPage: null,
  },
};

const elements = {
  form: document.getElementById('character-form'),
  nameInput: document.getElementById('name-input'),
  statusSelect: document.getElementById('status-select'),
  submitBtn: document.getElementById('submit-btn'),
  cancelBtn: document.getElementById('cancel-btn'),
  clearBtn: document.getElementById('clear-btn'),
  browseAllBtn: document.getElementById('browse-all-btn'),
  validationAlert: document.getElementById('validation-alert'),
  statusLive: document.getElementById('status-live'),
  resultsMeta: document.getElementById('results-meta'),
  statePanel: document.getElementById('state-panel'),
  resultsGrid: document.getElementById('results-grid'),
  paginationBar: document.getElementById('pagination-bar'),
  prevPageBtn: document.getElementById('prev-page-btn'),
  nextPageBtn: document.getElementById('next-page-btn'),
  pageIndicator: document.getElementById('page-indicator'),
  presetButtons: Array.from(document.querySelectorAll('.preset-btn')),
};

const FORM_FIELDS = [elements.nameInput, elements.statusSelect];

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
  FORM_FIELDS.forEach((field) => {
    field.setAttribute('aria-invalid', 'false');
  });
  elements.validationAlert.classList.add('is-hidden');
  elements.validationAlert.replaceChildren();
}

function showValidationErrors(errors, invalidFields) {
  FORM_FIELDS.forEach((field) => {
    const isInvalid = invalidFields.includes(field.id);
    field.setAttribute('aria-invalid', String(isInvalid));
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
    const firstField = document.getElementById(invalidFields[0]);
    if (firstField) {
      firstField.focus();
    }
  }
}

function updatePaginationUi({ visible, currentPage = 1, totalPages = 1, prevPage = null, nextPage = null }) {
  if (!visible || totalPages <= 1) {
    elements.paginationBar.classList.add('is-hidden');
    return;
  }

  elements.paginationBar.classList.remove('is-hidden');
  elements.prevPageBtn.disabled = prevPage === null;
  elements.nextPageBtn.disabled = nextPage === null;
  elements.pageIndicator.textContent = `Page ${currentPage} of ${totalPages}`;
}

function setLoadingUi(isLoading) {
  elements.submitBtn.disabled = isLoading;
  elements.cancelBtn.classList.toggle('is-hidden', !isLoading);
  elements.resultsGrid.setAttribute('aria-busy', String(isLoading));

  if (isLoading) {
    hideStatePanel(elements.statePanel);
    updatePaginationUi({ visible: false });
    renderLoadingSkeletons(elements.resultsGrid, 8);
  }
}

function abortActiveRequest({ byUser = false } = {}) {
  if (state.activeController) {
    state.userCancelled = byUser;
    state.activeController.abort();
    state.activeController = null;
  }
}

async function executeCharacterQuery({ name = '', status = '', page = 1 }) {
  // Cancel any stale in-flight request before issuing a new fetch()
  abortActiveRequest({ byUser: false });

  const controller = new AbortController();
  state.activeController = controller;
  state.userCancelled = false;
  state.lastQuery = { name, status, page };

  setLoadingUi(true);
  elements.resultsMeta.textContent = '';

  const filterSummary = [
    name ? `"${name}"` : null,
    status ? `status: ${status}` : null,
  ]
    .filter(Boolean)
    .join(', ');

  setStatusLine(
    filterSummary
      ? `Searching characters (${filterSummary}, page ${page})...`
      : `Loading all characters (page ${page})...`,
    'loading'
  );

  const startMs = performance.now();

  try {
    const payload = await fetchCharacters({
      name,
      status,
      page,
      signal: controller.signal,
    });

    if (state.activeController !== controller) {
      return;
    }

    state.activeController = null;
    setLoadingUi(false);

    const elapsedMs = Math.round(performance.now() - startMs);
    const totalCount = payload.info.count;
    const shownCount = payload.results.length;
    const noun = totalCount === 1 ? 'character' : 'characters';

    state.pagination = {
      currentPage: page,
      totalPages: payload.info.pages,
      prevPage: payload.info.prevPage,
      nextPage: payload.info.nextPage,
    };

    setStatusLine(`Showing ${shownCount} of ${totalCount} matching ${noun}.`);
    elements.resultsMeta.textContent = `${totalCount} total · page ${page}/${payload.info.pages} · ${elapsedMs} ms`;
    renderCharacterCards(elements.resultsGrid, payload.results);
    updatePaginationUi({
      visible: true,
      currentPage: page,
      totalPages: payload.info.pages,
      prevPage: payload.info.prevPage,
      nextPage: payload.info.nextPage,
    });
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
          message: 'The active character fetch was aborted via AbortController before completion.',
          actionLabel: 'Retry Query',
          onAction: () => executeCharacterQuery(state.lastQuery),
        });
      }
      return;
    }

    if (state.activeController !== controller) {
      return;
    }

    state.activeController = null;
    setLoadingUi(false);
    elements.resultsGrid.replaceChildren();
    updatePaginationUi({ visible: false });

    if (error instanceof ApiError && error.kind === 'not_found') {
      elements.resultsMeta.textContent = 'HTTP 404 · 0 results';
      setStatusLine('No matching characters found (404).', 'empty');
      renderStatePanel(elements.statePanel, {
        variant: 'empty',
        title: 'No Characters Found (404)',
        message: error.message,
        actionLabel: 'Browse All Characters',
        onAction: () => {
          elements.nameInput.value = '';
          elements.statusSelect.value = '';
          clearValidationErrors();
          executeCharacterQuery({ name: '', status: '', page: 1 });
        },
      });
      return;
    }

    const message =
      error instanceof Error
        ? error.message
        : 'An unexpected error occurred while fetching characters.';

    elements.resultsMeta.textContent = 'Fetch error';
    setStatusLine('Unable to load character data.', 'error');
    renderStatePanel(elements.statePanel, {
      variant: 'error',
      title: 'Network or API Error',
      message,
      actionLabel: 'Retry Request',
      onAction: () => executeCharacterQuery(state.lastQuery),
    });
  }
}

function handleFormSubmit(event) {
  event.preventDefault();
  clearValidationErrors();

  const validation = validateCharacterQuery({
    name: elements.nameInput.value,
    status: elements.statusSelect.value,
  });

  if (!validation.valid) {
    showValidationErrors(validation.errors, validation.invalidFields);
    setStatusLine('Validation failed. Fix highlighted fields before fetching.', 'error');
    return;
  }

  executeCharacterQuery({
    name: validation.data.name,
    status: validation.data.status,
    page: 1,
  });
}

function handleClear() {
  abortActiveRequest({ byUser: false });
  setLoadingUi(false);
  clearValidationErrors();
  hideStatePanel(elements.statePanel);
  updatePaginationUi({ visible: false });
  elements.resultsGrid.replaceChildren();
  elements.resultsMeta.textContent = '';

  elements.nameInput.value = '';
  elements.statusSelect.value = '';
  state.lastQuery = { name: '', status: '', page: 1 };

  setStatusLine('Search cleared. Enter a character name or select a status.');
}

function bindEvents() {
  elements.form.addEventListener('submit', handleFormSubmit);

  elements.cancelBtn.addEventListener('click', () => {
    abortActiveRequest({ byUser: true });
  });

  elements.clearBtn.addEventListener('click', handleClear);

  elements.browseAllBtn.addEventListener('click', () => {
    elements.nameInput.value = '';
    elements.statusSelect.value = '';
    clearValidationErrors();
    executeCharacterQuery({ name: '', status: '', page: 1 });
  });

  elements.prevPageBtn.addEventListener('click', () => {
    if (state.pagination.prevPage) {
      executeCharacterQuery({
        name: state.lastQuery.name,
        status: state.lastQuery.status,
        page: state.pagination.prevPage,
      });
    }
  });

  elements.nextPageBtn.addEventListener('click', () => {
    if (state.pagination.nextPage) {
      executeCharacterQuery({
        name: state.lastQuery.name,
        status: state.lastQuery.status,
        page: state.pagination.nextPage,
      });
    }
  });

  FORM_FIELDS.forEach((field) => {
    const clearIfInvalid = () => {
      if (field.getAttribute('aria-invalid') === 'true') {
        FORM_FIELDS.forEach((item) => item.setAttribute('aria-invalid', 'false'));
      }
      if (!elements.validationAlert.classList.contains('is-hidden')) {
        elements.validationAlert.classList.add('is-hidden');
      }
    };
    field.addEventListener('input', clearIfInvalid);
    field.addEventListener('change', clearIfInvalid);
  });

  elements.presetButtons.forEach((button) => {
    button.addEventListener('click', () => {
      const presetName = button.dataset.presetName || '';
      const presetStatus = button.dataset.presetStatus || '';

      elements.nameInput.value = presetName;
      elements.statusSelect.value = presetStatus;
      clearValidationErrors();

      const validation = validateCharacterQuery({
        name: presetName,
        status: presetStatus,
      });

      if (validation.valid) {
        executeCharacterQuery({
          name: validation.data.name,
          status: validation.data.status,
          page: 1,
        });
      }
    });
  });
}

function init() {
  bindEvents();
  executeCharacterQuery({ name: '', status: '', page: 1 });
}

init();
