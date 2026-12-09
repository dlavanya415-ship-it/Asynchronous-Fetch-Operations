function getInitials(name) {
  const parts = String(name || '')
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (parts.length === 0) return '?';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
}

function getStatusMeta(status) {
  if (status === 'Alive') {
    return { className: 'status-alive', symbol: '●', label: 'Alive' };
  }
  if (status === 'Dead') {
    return { className: 'status-dead', symbol: '✕', label: 'Dead' };
  }
  return { className: 'status-unknown', symbol: '?', label: 'Unknown' };
}

function createDetailRow(label, value) {
  const row = document.createElement('div');
  row.className = 'detail-row';

  const term = document.createElement('dt');
  term.className = 'detail-term';
  term.textContent = label;

  const val = document.createElement('dd');
  val.className = 'detail-value';
  val.textContent = value;

  row.append(term, val);
  return row;
}

function createPortraitElement(character) {
  const frame = document.createElement('div');
  frame.className = 'portrait-frame';

  const renderFallback = () => {
    const fallback = document.createElement('div');
    fallback.className = 'portrait-fallback';
    fallback.setAttribute('aria-label', `${character.name} portrait unavailable`);
    fallback.textContent = getInitials(character.name);
    frame.replaceChildren(fallback);
  };

  if (!character.image) {
    renderFallback();
    return frame;
  }

  const img = document.createElement('img');
  img.className = 'character-portrait';
  img.src = character.image;
  img.alt = `Portrait of ${character.name}`;
  img.loading = 'lazy';
  img.referrerPolicy = 'no-referrer';
  img.addEventListener('error', renderFallback, { once: true });

  frame.appendChild(img);
  return frame;
}

/**
 * Safely renders character cards using createElement, textContent, and DocumentFragment.
 * @param {HTMLElement} container
 * @param {Array} characters
 */
export function renderCharacterCards(container, characters) {
  const fragment = document.createDocumentFragment();

  characters.forEach((character) => {
    const card = document.createElement('article');
    card.className = 'character-card';

    const portrait = createPortraitElement(character);

    const body = document.createElement('div');
    body.className = 'card-body';

    const header = document.createElement('div');
    header.className = 'card-header';

    const nameHeading = document.createElement('h3');
    nameHeading.className = 'card-title';
    nameHeading.textContent = character.name;

    const statusMeta = getStatusMeta(character.status);
    const badge = document.createElement('span');
    badge.className = `status-badge ${statusMeta.className}`;

    const glyph = document.createElement('span');
    glyph.setAttribute('aria-hidden', 'true');
    glyph.textContent = statusMeta.symbol;

    const statusText = document.createElement('span');
    statusText.textContent = statusMeta.label;

    badge.append(glyph, statusText);
    header.append(nameHeading, badge);

    const details = document.createElement('dl');
    details.className = 'card-details';
    details.append(
      createDetailRow('Species', character.species),
      createDetailRow('Origin', character.originName)
    );

    body.append(header, details);
    card.append(portrait, body);
    fragment.appendChild(card);
  });

  container.replaceChildren(fragment);
}

/**
 * Renders loading skeleton cards via DocumentFragment.
 * @param {HTMLElement} container
 * @param {number} count
 */
export function renderLoadingSkeletons(container, count = 8) {
  const fragment = document.createDocumentFragment();
  const safeCount = Math.max(1, Math.min(12, count));

  for (let i = 0; i < safeCount; i += 1) {
    const card = document.createElement('div');
    card.className = 'skeleton-card';
    card.setAttribute('aria-hidden', 'true');

    const media = document.createElement('div');
    media.className = 'skeleton-media';

    const body = document.createElement('div');
    body.className = 'skeleton-body';

    const titleLine = document.createElement('div');
    titleLine.className = 'skeleton-line is-title';

    const subLine = document.createElement('div');
    subLine.className = 'skeleton-line is-subtitle';

    body.append(titleLine, subLine);
    card.append(media, body);
    fragment.appendChild(card);
  }

  container.replaceChildren(fragment);
}

/**
 * Renders 404/no-results, network/API error, or cancelled state inside the state panel.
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
