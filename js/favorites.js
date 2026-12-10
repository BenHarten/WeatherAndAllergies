// ============ FAVORITES (stored in localStorage, per browser) ============
const FAVORITES_KEY = 'favoriteLocations';
const MAX_FAVORITES = 10;

function getFavorites() {
  try {
    const list = JSON.parse(localStorage.getItem(FAVORITES_KEY));
    return Array.isArray(list)
      ? list.filter(f => f && typeof f.lat === 'number' && typeof f.lon === 'number' && typeof f.name === 'string')
      : [];
  } catch(e) {
    return [];
  }
}

function saveFavorites(list) {
  try {
    localStorage.setItem(FAVORITES_KEY, JSON.stringify(list));
  } catch(e) {
    // Storage full or unavailable (e.g. some private modes) – ignore
  }
}

// Compare rounded coords (~100 m) so geolocation jitter doesn't create duplicates
function sameCoords(aLat, aLon, bLat, bLon) {
  return Number(aLat).toFixed(3) === Number(bLat).toFixed(3) &&
         Number(aLon).toFixed(3) === Number(bLon).toFixed(3);
}

function isFavorite(lat, lon) {
  return getFavorites().some(f => sameCoords(f.lat, f.lon, lat, lon));
}

function removeFavorite(lat, lon) {
  saveFavorites(getFavorites().filter(f => !sameCoords(f.lat, f.lon, lat, lon)));
  renderFavorites();
}

function toggleFavorite(lat, lon, name) {
  if(lat == null || lon == null) return;
  if(isFavorite(lat, lon)) {
    removeFavorite(lat, lon);
    return;
  }
  const list = getFavorites();
  if(list.length >= MAX_FAVORITES) {
    alert(`Maximal ${MAX_FAVORITES} Favoriten möglich.`);
    return;
  }
  list.push({ lat, lon, name });
  saveFavorites(list);
  // Best-effort request to protect storage from eviction (Chrome/Firefox)
  if(navigator.storage && navigator.storage.persist) {
    navigator.storage.persist().catch(() => {});
  }
  renderFavorites();
}

function shortName(name) {
  return String(name).split(',')[0].trim();
}

function renderFavorites() {
  const favorites = getFavorites();
  const curLat = state.currentForecastLat;
  const curLon = state.currentForecastLon;

  // Star button
  const btn = el('favBtn');
  const active = curLat != null && favorites.some(f => sameCoords(f.lat, f.lon, curLat, curLon));
  btn.textContent = active ? '★' : '☆';
  btn.title = active ? 'Aus Favoriten entfernen' : 'Zu Favoriten hinzufügen';
  btn.setAttribute('aria-label', btn.title);
  btn.setAttribute('aria-pressed', String(active));

  // Chip bar
  const bar = el('favoritesBar');
  bar.replaceChildren();
  favorites.forEach(f => {
    const chip = document.createElement('div');
    chip.className = 'fav-chip';
    if(curLat != null && sameCoords(f.lat, f.lon, curLat, curLon)) chip.classList.add('active');
    chip.title = f.name;

    const label = document.createElement('button');
    label.className = 'fav-chip-label';
    label.textContent = shortName(f.name);
    label.addEventListener('click', () => {
      setCachedLocation(f.lat, f.lon, f.name);
      loadForLocation(f.lat, f.lon, f.name);
    });

    const remove = document.createElement('button');
    remove.className = 'fav-chip-remove';
    remove.textContent = '×';
    remove.title = 'Aus Favoriten entfernen';
    remove.setAttribute('aria-label', `${shortName(f.name)} aus Favoriten entfernen`);
    remove.addEventListener('click', () => removeFavorite(f.lat, f.lon));

    chip.append(label, remove);
    bar.appendChild(chip);
  });

  // On mobile the bar scrolls horizontally – keep the active favorite visible
  const activeChip = bar.querySelector('.fav-chip.active');
  if(activeChip && bar.scrollWidth > bar.clientWidth) {
    const barRect = bar.getBoundingClientRect();
    const chipRect = activeChip.getBoundingClientRect();
    const margin = 24; // keep clear of the faded edges
    if(chipRect.left < barRect.left + margin || chipRect.right > barRect.right - margin) {
      bar.scrollLeft += chipRect.left - barRect.left - margin;
    }
  }
}
