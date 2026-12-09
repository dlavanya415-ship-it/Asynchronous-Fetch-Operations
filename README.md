# Rick and Morty Character Explorer

A Level 2 web application built with **HTML5**, **CSS3**, and **Vanilla JavaScript (ES Modules)** that consumes exclusively the public [Rick and Morty API](https://rickandmortyapi.com/api/character) via `fetch()` and `async/await` to render responsive character cards.

---

## 1. API Endpoint Used

This application queries **only** the Rick and Morty Character endpoint:

- **Base URL**: `https://rickandmortyapi.com/api/character`
- **Supported Query Parameters**:
  - `name` — Filter characters by name (e.g., `?name=Rick`)
  - `status` — Filter characters by life status (`alive`, `dead`, or `unknown`)
  - `page` — Paginated result page (`1..N`)

When no characters match a query, the API returns **HTTP 404** (`{ "error": "There is nothing here" }`), which triggers the application's dedicated 404 empty-results state.

---

## 2. Input Validation Rules

All form submissions are validated client-side in `src/validation.js` **before** calling `fetch()`. Validation errors mark failing inputs with `aria-invalid="true"`, move focus to the first invalid field, display an assertive `role="alert"` banner, and announce status updates via `aria-live="polite"`:

1. **Blank Submissions Without a Status**:
   - Submitting an empty or whitespace-only name when `status` is unset (`""`) is rejected.
   - Selecting `Alive`, `Dead`, or `Unknown` allows searching by status alone without requiring a name.
2. **Minimum Length**:
   - When a character name is entered, trimmed names shorter than **2 characters** are rejected.
3. **Maximum Length**:
   - Trimmed character names longer than **40 characters** are rejected.
4. **Allowed Characters**:
   - Character names only permit letters (`A–Z`, `a–z`), numbers (`0–9`), spaces, periods (`.`), hyphens (`-`), and apostrophes (`'`), and must contain at least one alphanumeric character. Symbols such as `@`, `#`, `$`, `%`, `!`, `<`, `>`, or punctuation-only strings like `"---"` are rejected.

---

## 3. Async Handling, Errors & Request Cancellation

- **Loading States**: Disables the submit button, displays **Cancel Request**, sets `aria-busy="true"` on the grid, and renders skeleton placeholder cards via `DocumentFragment`.
- **Stale Request Cancellation (`AbortController`)**: Starting any search, quick filter, pagination request, or reset automatically aborts any active in-flight `fetch()` request so stale responses never overwrite newer results. Users can also manually abort mid-request via **Cancel Request**.
- **404 No-Results & Error States**:
  - **HTTP 404**: Displays a clear warning panel ("No Characters Found (404)") with a one-click **Browse All Characters** recovery button.
  - **HTTP `4xx`/`5xx` & Network Errors**: Distinguishes offline/network failures from API errors and provides a **Retry Request** button.

---

## 4. Safe DOM Rendering & Responsive CSS3 Grid

- **Zero `innerHTML`**: Character cards, portrait fallbacks, status badges (`Alive`, `Dead`, `Unknown`), species rows, and origin rows are built strictly with `document.createElement`, `textContent`, and `DocumentFragment` (`src/render.js`).
- **Responsive Layout**: Uses CSS Grid (`repeat(auto-fill, minmax(min(100%, 270px), 1fr))`), `:focus-visible` keyboard indicators, and `@media (prefers-reduced-motion: reduce)` (`src/styles.css`).

---

## 5. Project Structure

```text
.
├── index.html          # Semantic HTML5 document & ARIA alert/live regions
├── src/
│   ├── styles.css      # Pure CSS3 tokens & responsive CSS Grid layout
│   ├── validation.js   # Pre-fetch character name & status validators
│   ├── api.js          # fetch() + async/await client for /api/character
│   ├── render.js       # Safe createElement, textContent & DocumentFragment renderer
│   └── main.js         # Application state, AbortController & event wiring
├── package.json        # Optional Vite dev/build tooling
└── README.md           # Project documentation
```

---

## 6. How to Run the Project Locally

Because the application uses standard browser ES Modules (`<script type="module" src="./src/main.js">`) with no runtime framework dependencies, you can run it with any local static web server or with Vite.

### Option A: Static HTTP Server (No Build Required)

```bash
python3 -m http.server 3000
```

Then open `http://localhost:3000` in your browser. (Avoid opening `index.html` directly via `file://`, as browsers restrict ES module imports over the `file://` protocol.)

### Option B: Vite Development Server

```bash
npm install
npm run dev
```

To build for production into `dist/`:

```bash
npm run build
```
