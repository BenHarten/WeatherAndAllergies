// ============ UTILITIES ============
const el = id => document.getElementById(id);

const setButtonState = (btn, disabled, opacity = '1') => {
  btn.disabled = disabled;
  btn.style.opacity = opacity;
};

function showError(msg) {
  el('weatherContent').innerHTML = `<p class="muted">${msg}</p>`;
}

function updateDateDisplay() {
  const today = new Date();
  const dateStr = today.toLocaleDateString('de-DE', {weekday: 'short', year: 'numeric', month: 'short', day: 'numeric', timeZone: CONFIG.TIMEZONE});
  el('locationDate').textContent = dateStr;
}

// Generic card renderer for left/right layout
function renderCard(elementId, leftHTML, rightHTML, containerClass) {
  const rightContent = rightHTML ? `<div class="${containerClass}-right">${rightHTML}</div>` : '';
  el(elementId).innerHTML = `
    <div class="${containerClass}-container">
      <div class="${containerClass}-left">${leftHTML}</div>
      ${rightContent}
    </div>
  `;
}

// Date formatting helpers. Inputs are date-only strings (YYYY-MM-DD), which JS parses
// as UTC midnight – so format in UTC, otherwise browsers west of UTC show the previous day.
function formatDayName(date) {
  return new Date(date).toLocaleDateString('de-DE', {weekday: 'long', timeZone: 'UTC'});
}

function formatDayDate(date) {
  return new Date(date).toLocaleDateString('de-DE', {month: 'long', day: 'numeric', timeZone: 'UTC'});
}

function formatDayShort(date) {
  return new Date(date).toLocaleDateString('de-DE', {month: 'numeric', day: 'numeric', timeZone: 'UTC'});
}

// ============ HELPER FUNCTIONS FOR DATA PROCESSING ============

/**
 * Get date string (YYYY-MM-DD) for a given number of days offset from today
 * @param {number} daysOffset - Number of days to add (0 = today)
 * @returns {string} Date string in YYYY-MM-DD format
 */
// Today's date (YYYY-MM-DD) plus an offset, in the API time zone (CONFIG.TIMEZONE).
// Must match the API's time strings, not the browser's local date.
function getDateString(daysOffset = 0) {
  const today = new Date().toLocaleDateString('sv-SE', { timeZone: CONFIG.TIMEZONE });
  const date = new Date(today + 'T12:00:00Z');
  date.setUTCDate(date.getUTCDate() + daysOffset);
  return date.toISOString().slice(0, 10);
}

// Current hour (0–23) in the API time zone
function getCurrentHour() {
  return Number(new Intl.DateTimeFormat('en-GB', { hour: '2-digit', hourCycle: 'h23', timeZone: CONFIG.TIMEZONE }).format(new Date()));
}

/**
 * Extract max pollen values for a specific day from hourly Open-Meteo data
 * @param {object} hourlyData - Open-Meteo hourly data object
 * @param {string} dateStr - Target date in YYYY-MM-DD format
 * @returns {object} Object with max values for each pollen type
 */
function extractOpenMeteoMaxValuesForDay(hourlyData, dateStr) {
  const values = { ...EMPTY_POLLEN_VALUES };
  
  if (!hourlyData?.hourly?.time) return values;
  
  hourlyData.hourly.time.forEach((timeStr, i) => {
    // Times are local (Europe/Berlin) strings like "2026-12-10T14:00" – match on the date part
    if (timeStr.startsWith(dateStr)) {
      if (hourlyData.hourly.alder_pollen?.[i]) values.alder = Math.max(values.alder, hourlyData.hourly.alder_pollen[i]);
      if (hourlyData.hourly.birch_pollen?.[i]) values.birch = Math.max(values.birch, hourlyData.hourly.birch_pollen[i]);
      if (hourlyData.hourly.grass_pollen?.[i]) values.grass = Math.max(values.grass, hourlyData.hourly.grass_pollen[i]);
      if (hourlyData.hourly.mugwort_pollen?.[i]) values.mugwort = Math.max(values.mugwort, hourlyData.hourly.mugwort_pollen[i]);
      if (hourlyData.hourly.ragweed_pollen?.[i]) values.ragweed = Math.max(values.ragweed, hourlyData.hourly.ragweed_pollen[i]);
      if (hourlyData.hourly.olive_pollen?.[i]) values.olive = Math.max(values.olive, hourlyData.hourly.olive_pollen[i]);
    }
  });
  
  return values;
}

const OPEN_METEO_POLLEN_KEYS = ['alder_pollen', 'birch_pollen', 'grass_pollen', 'mugwort_pollen', 'ragweed_pollen', 'olive_pollen'];

/**
 * Dates (YYYY-MM-DD) for which Open-Meteo returned at least one actual pollen value.
 * Open-Meteo pollen only covers Europe and only a few days ahead; outside that it
 * returns null for every hour – which means "no data", not "no pollen".
 * @param {object} hourlyData - Open-Meteo response
 * @returns {Set<string>}
 */
function getOpenMeteoPollenDays(hourlyData) {
  const days = new Set();
  const h = hourlyData?.hourly;
  if (!h?.time) return days;
  h.time.forEach((timeStr, i) => {
    if (OPEN_METEO_POLLEN_KEYS.some(k => h[k]?.[i] != null)) days.add(timeStr.slice(0, 10));
  });
  return days;
}

/**
 * Get top pollen types from a pollen data object
 * @param {object} pollenData - Object with pollen types as keys and values
 * @param {object} namesMap - Map of pollen type keys to German names
 * @param {number} count - Number of top types to return (default: 2)
 * @param {number} minValue - Minimum value threshold (default: 0)
 * @returns {array} Array of top pollen type names
 */
function getTopPollenTypes(pollenData, namesMap, count = 2, minValue = 0) {
  return Object.entries(pollenData)
    .sort(([,a], [,b]) => b - a)
    .filter(([,v]) => v > minValue)
    .slice(0, count)
    .map(([k]) => namesMap[k] || k);
}

// Simple API response caching
const apiCache = {};

function getCachedFetch(url, ttl = CONFIG.CACHE_TTL) {
  const now = Date.now();
  const cached = apiCache[url];
  
  // Return cached data if still fresh
  if(cached && (now - cached.timestamp) < ttl) {
    return Promise.resolve(cached.data);
  }
  
  // Fetch fresh data and cache it
  return fetch(url)
    .then(response => {
      if(!response.ok) throw new Error(`HTTP ${response.status}`);
      return response.json();
    })
    .then(data => {
      apiCache[url] = { data, timestamp: now };
      return data;
    });
}
