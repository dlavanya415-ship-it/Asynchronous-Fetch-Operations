# Atmos Atlas — Open-Meteo Weather Telemetry Explorer

Atmos Atlas is a Level 2 web application built with **semantic HTML5**, **CSS3**, and **Vanilla JavaScript (ES Modules)**. It consumes the public **Open-Meteo Geocoding & Weather Forecast APIs** using `fetch()` and `async/await` to render live meteorological telemetry cards inside a responsive CSS Grid layout.

---

## 1. Public APIs Used

Atmos Atlas uses two CORS-enabled, keyless endpoints from [Open-Meteo](https://open-meteo.com/):

1. **Open-Meteo Geocoding API** (City Search mode)
   - Endpoint: `https://geocoding-api.open-meteo.com/v1/search`
   - Query parameters: `name`, `count` (`1–12`), `language=en`, `format=json`
   - Purpose: Resolves city or town names to geographic coordinates, country/region metadata, and elevation.

2. **Open-Meteo Weather Forecast API** (Both City Search & Coordinate Lookup modes)
   - Endpoint: `https://api.open-meteo.com/v1/forecast`
   - Query parameters:
     - `latitude`, `longitude` (supports comma-separated batch arrays in City Search mode)
     - `current=temperature_2m,relative_humidity_2m,apparent_temperature,precipitation,weather_code,wind_speed_10m`
     - `daily=weather_code,temperature_2m_max,temperature_2m_min`
     - `forecast_days` (`5` in city mode, `1–14` in coordinate mode)
     - `temperature_unit` (`celsius` or `fahrenheit`)
     - `wind_speed_unit=kmh`, `timezone=auto`

---

## 2. Input Validation Rules

All user inputs are validated on the client in `src/validation.js` **before** any `fetch()` call is executed. Validation failures update `aria-invalid="true"` on failing inputs, move focus to the first invalid control, announce errors via an assertive `role="alert"` banner, and update the polite `role="status"` region.

### City Search Mode
- **City or Location Name (`city-input`)**:
  - Must not be empty or whitespace-only.
  - Length must be between **2 and 60 characters** (after trimming).
  - Allowed characters: Unicode letters (`\p{L}`), spaces, hyphens (`-`), apostrophes (`'`, `’`), periods (`.`), and commas (`,`).
  - Must contain at least one letter (rejects punctuation-only strings like `"---"`).
  - Digits and special symbols (e.g., `@`, `#`, `$`, `%`, `123`) are rejected.
- **Max Stations (`limit-input`)**:
  - Required whole number (integer) between **1 and 12**.

### Coordinate Lookup Mode
- **Latitude (`lat-input`)**:
  - Required finite decimal or integer within **-90 to 90**.
- **Longitude (`lon-input`)**:
  - Required finite decimal or integer within **-180 to 180**.
- **Forecast Horizon (`days-input`)**:
  - Required whole number (integer) between **1 and 14** days.

---

## 3. Async States, Error Handling & Cancellation

- **Loading State**: Disables submit, reveals the **Cancel Request** button, sets `aria-busy="true"` on the grid, and renders accessible skeleton placeholder cards via `DocumentFragment`.
- **Request Cancellation (`AbortController`)**:
  - Every new query automatically aborts any previous in-flight request so stale responses never overwrite newer results.
  - Clicking **Cancel Request** explicitly aborts the active `fetch()` signal and renders a recoverable cancelled state panel.
- **404 / No-Results State**: Handles both HTTP `404` responses and empty geocoding result sets (`results: undefined`) with a clear warning banner and one-click recovery preset.
- **Network / API Errors**: Distinguishes offline/DNS failures (`TypeError`) from HTTP `4xx`/`5xx` API responses (extracting Open-Meteo `reason` details when present) with a **Retry Request** action.

---

## 4. Safe DOM Rendering & Responsive Layout

- **Zero `innerHTML`**: All dynamic cards, inline SVG weather glyphs (`document.createElementNS`), metric lists, expandable multi-day forecasts, and state panels are built strictly using `document.createElement`, `textContent`, and `DocumentFragment` (`src/render.js`).
- **Responsive CSS3 Grid**: Uses `grid-template-columns: repeat(auto-fill, minmax(min(100%, 330px), 1fr))` with tabular numerals (`font-variant-numeric: tabular-nums`), `:focus-visible` keyboard outlines, and `@media (prefers-reduced-motion: reduce)` support (`src/styles.css`).

---

## 5. Project Structure

```text
.
├── index.html          # Semantic HTML5 document & ARIA live regions
├── src/
│   ├── styles.css      # Pure CSS3 custom properties & responsive Grid layout
│   ├── validation.js   # Pre-fetch input validators (city, ranges, coordinates)
│   ├── api.js          # Open-Meteo async/await fetch client & AbortController support
│   ├── render.js       # Safe DOM rendering with createElement, textContent & DocumentFragment
│   └── main.js         # State controller, event wiring & accessibility updates
├── package.json        # Optional Vite dev/build tooling
└── README.md           # Project documentation
```

---

## 6. Running the Project Locally

Because this application uses native browser ES Modules (`<script type="module" src="./src/main.js">`) with zero runtime framework dependencies, you can run it either with any static HTTP server or with Vite.

### Option A: Using Any Static HTTP Server (No Build Step)

```bash
# Python 3 built-in HTTP server
python3 -m http.server 3000
```

Then open `http://localhost:3000` in your browser. (Avoid opening `index.html` via `file://` because browsers block ES module imports over `file://` CORS.)

### Option B: Using Vite (Node.js)

```bash
npm install
npm run dev
```

To generate a production bundle in `dist/`:

```bash
npm run build
```

---

## 7. Pushing to GitHub

Run these commands from the project root directory:

```bash
# 1. Initialize Git repository (skip if already initialized)
git init

# 2. Ensure main branch is active
git branch -M main

# 3. Stage all project files (node_modules and dist are ignored via .gitignore)
git add .

# 4. Create initial commit
git commit -m "Build Atmos Atlas Level 2 weather explorer with Open-Meteo API"

# 5. Link your GitHub repository (replace <username> and <repo-name>)
git remote add origin https://github.com/<username>/<repo-name>.git

# 6. Push to GitHub
git push -u origin main
```
