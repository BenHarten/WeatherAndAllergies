// ============ DWD POLLEN API INTEGRATION ============
// Deutscher Wetterdienst (DWD) provides detailed pollen data for Germany
// Including: Hasel, Erle, Birke, Esche, Gräser, Roggen, Beifuß, Ambrosia

const DWD_POLLEN_NAMES = {
  'Hasel': 'Hasel',
  'Erle': 'Erle',
  'Birke': 'Birke',
  'Esche': 'Esche',
  'Graeser': 'Gräser',
  'Roggen': 'Roggen',
  'Beifuss': 'Beifuß',
  'Ambrosia': 'Ambrosia'
};

// Approximate centroids for all DWD pollen regions
// Used for nearest-region lookup when exact bounding box match fails
const DWD_REGION_CENTROIDS = [
  { region_id: 10,  partregion_id: -1,  lat: 54.0, lon: 10.0  }, // Schleswig-Holstein und Hamburg
  { region_id: 20,  partregion_id: -1,  lat: 53.8, lon: 12.5  }, // Mecklenburg-Vorpommern
  { region_id: 30,  partregion_id: -1,  lat: 52.6, lon:  9.5  }, // Niedersachsen und Bremen
  { region_id: 40,  partregion_id: 41,  lat: 51.8, lon:  7.5  }, // NRW Nord
  { region_id: 40,  partregion_id: 42,  lat: 51.0, lon:  7.2  }, // NRW Süd
  { region_id: 50,  partregion_id: -1,  lat: 52.5, lon: 13.4  }, // Brandenburg und Berlin
  { region_id: 60,  partregion_id: -1,  lat: 51.9, lon: 11.5  }, // Sachsen-Anhalt
  { region_id: 70,  partregion_id: -1,  lat: 51.0, lon: 11.0  }, // Thüringen
  { region_id: 80,  partregion_id: -1,  lat: 51.1, lon: 13.3  }, // Sachsen
  { region_id: 90,  partregion_id: -1,  lat: 49.8, lon: 11.0  }, // Bayern Nord
  { region_id: 90,  partregion_id: 91,  lat: 49.5, lon: 12.5  }, // Bayern Nordost
  { region_id: 100, partregion_id: -1,  lat: 48.1, lon: 11.5  }, // Bayern Süd
  { region_id: 100, partregion_id: 101, lat: 47.6, lon: 11.0  }, // Bayern Alpen
  { region_id: 110, partregion_id: 111, lat: 49.2, lon:  8.8  }, // Baden-Württemberg Nord
  { region_id: 110, partregion_id: 112, lat: 48.1, lon:  8.5  }, // Baden-Württemberg Süd
  { region_id: 120, partregion_id: -1,  lat: 48.8, lon: 11.5  }, // Bayern gesamt
  { region_id: 130, partregion_id: -1,  lat: 49.8, lon:  7.5  }, // Saarland und Rheinland-Pfalz
  { region_id: 140, partregion_id: -1,  lat: 50.6, lon:  9.0  }, // Hessen
];

// Convert DWD level (0, 0-1, 1, 1-2, 2, 2-3, 3) to numeric value
// Scale to match Open-Meteo's range for visual consistency
// DWD: 0-3 scale → Mapped to align with category thresholds (0, 10, 30, 80, 150)
function dwdLevelToNumber(level) {
  if (!level || level === '0') return 0;        // keine Belastung → keine (0/5)
  if (level === '0-1') return 8;                // keine bis geringe → sehr_niedrig (1/5)
  if (level === '1') return 20;                 // geringe Belastung → niedrig (2/5)
  if (level === '1-2') return 55;               // geringe bis mittlere → mäßig (3/5)
  if (level === '2') return 110;                // mittlere Belastung = mäßig (3/5)
  if (level === '2-3') return 180;              // mittlere bis hohe → hoch (4/5)
  if (level === '3') return 250;                // hohe Belastung → sehr_hoch (5/5)
  return 0;
}

// Simplified outline of Germany as [lon, lat] points (accuracy roughly 10–20 km).
// DWD only publishes pollen data for Germany, so locations outside must not be
// mapped to the "nearest" German region.
const GERMANY_OUTLINE = [
  [7.0, 53.7], [8.6, 53.9], [8.9, 54.0], [8.4, 54.3], [8.2, 55.06], [9.45, 54.84],
  [10.0, 54.6], [11.0, 54.5], [11.3, 54.45], [12.3, 54.5], [13.3, 54.7], [13.7, 54.6], [14.2, 54.0],
  [14.25, 53.9], [14.4, 53.3], [14.1, 52.85], [14.6, 52.6], [14.7, 52.1], [15.04, 51.27],
  [15.05, 51.0], [14.82, 50.87], [14.3, 51.05], [13.4, 50.65], [12.95, 50.4], [12.1, 50.3],
  [12.5, 49.98], [12.4, 49.7], [13.0, 49.3], [13.8, 48.78], [13.45, 48.56], [13.0, 48.25],
  [12.9, 47.95], [13.0, 47.85], [13.1, 47.5], [12.8, 47.6], [12.2, 47.6], [11.4, 47.4],
  [10.45, 47.3], [9.6, 47.5], [8.6, 47.6], [7.6, 47.55], [7.5, 47.7], [7.8, 48.5],
  [8.2, 48.97], [7.0, 49.1], [6.4, 49.45], [6.5, 49.8], [6.1, 50.15], [6.4, 50.35],
  [6.0, 50.75], [6.1, 51.0], [5.9, 51.05], [6.2, 51.4], [5.95, 51.8], [6.8, 51.95],
  [7.05, 52.25], [6.7, 52.5], [7.05, 52.65], [7.2, 53.2], [6.6, 53.6]
];

// Places that count as Germany even outside the outline (offshore islands): [lat, lon, radius km]
const GERMANY_EXTRA_AREAS = [
  [54.18, 7.885, 6] // Helgoland
];

// Points this close to the outline also count – covers towns right on the border
// (e.g. Kehl, Breisach) at the cost of including towns just across it, whose
// pollen situation is practically the same.
const GERMANY_BORDER_TOLERANCE_KM = 8;

// Approximate distance in km between two points (equirectangular projection, fine at this scale)
function approxDistanceKm(lat1, lon1, lat2, lon2) {
  const x = (lon2 - lon1) * 111.32 * Math.cos((lat1 + lat2) / 2 * Math.PI / 180);
  const y = (lat2 - lat1) * 110.57;
  return Math.hypot(x, y);
}

// Distance in km from a point to the closest edge of the outline
function distanceToGermanyOutlineKm(lat, lon) {
  const kx = 111.32 * Math.cos(lat * Math.PI / 180), ky = 110.57;
  let best = Infinity;
  for (let i = 0, j = GERMANY_OUTLINE.length - 1; i < GERMANY_OUTLINE.length; j = i++) {
    const ax = (GERMANY_OUTLINE[j][0] - lon) * kx, ay = (GERMANY_OUTLINE[j][1] - lat) * ky;
    const bx = (GERMANY_OUTLINE[i][0] - lon) * kx, by = (GERMANY_OUTLINE[i][1] - lat) * ky;
    const dx = bx - ax, dy = by - ay;
    const t = Math.max(0, Math.min(1, -(ax * dx + ay * dy) / (dx * dx + dy * dy)));
    best = Math.min(best, Math.hypot(ax + t * dx, ay + t * dy));
  }
  return best;
}

function isInGermany(lat, lon) {
  if (GERMANY_EXTRA_AREAS.some(([aLat, aLon, r]) => approxDistanceKm(lat, lon, aLat, aLon) <= r)) return true;
  return isInsideGermanyOutline(lat, lon) || distanceToGermanyOutlineKm(lat, lon) <= GERMANY_BORDER_TOLERANCE_KM;
}

// Ray-casting point-in-polygon test
function isInsideGermanyOutline(lat, lon) {
  let inside = false;
  for (let i = 0, j = GERMANY_OUTLINE.length - 1; i < GERMANY_OUTLINE.length; j = i++) {
    const [xi, yi] = GERMANY_OUTLINE[i];
    const [xj, yj] = GERMANY_OUTLINE[j];
    if ((yi > lat) !== (yj > lat) && lon < (xj - xi) * (lat - yi) / (yj - yi) + xi) {
      inside = !inside;
    }
  }
  return inside;
}

// Find the closest DWD region to given coordinates using Euclidean distance
function findDWDRegion(lat, lon, data) {
  let bestRegion = null;
  let bestDist = Infinity;

  DWD_REGION_CENTROIDS.forEach(centroid => {
    const dist = Math.pow(lat - centroid.lat, 2) + Math.pow(lon - centroid.lon, 2);
    if (dist >= bestDist) return;

    const match = data.content.find(r =>
      r.region_id === centroid.region_id &&
      (centroid.partregion_id === -1 || r.partregion_id === centroid.partregion_id)
    );
    if (match) {
      bestDist = dist;
      bestRegion = match;
    }
  });

  return bestRegion || data.content[0];
}

// Fetch DWD pollen data
async function fetchDWDPollen(lat, lon) {
  if (!isInGermany(lat, lon)) return null; // DWD covers Germany only

  const url = './data/dwd-pollen.json';

  try {
    const response = await fetch(url);
    if (!response.ok) {
      console.error('DWD Proxy returned status:', response.status);
      return null;
    }
    const data = await response.json();
    
    const region = findDWDRegion(lat, lon, data);
    if (!region || !region.Pollen) {
      return null;
    }
    
    // Convert DWD format to our format
    const pollenData = {
      today: {},
      tomorrow: {},
      dayAfterTomorrow: {}
    };
    
    Object.keys(DWD_POLLEN_NAMES).forEach(pollenType => {
      if (region.Pollen[pollenType]) {
        pollenData.today[pollenType] = dwdLevelToNumber(region.Pollen[pollenType].today);
        pollenData.tomorrow[pollenType] = dwdLevelToNumber(region.Pollen[pollenType].tomorrow);
        pollenData.dayAfterTomorrow[pollenType] = dwdLevelToNumber(region.Pollen[pollenType].dayafter_to);
      }
    });
    
    return {
      region: region.region_name,
      partregion: region.partregion_name,
      lastUpdate: data.last_update,
      nextUpdate: data.next_update,
      data: pollenData
    };
  } catch (e) {
    console.error('DWD Pollen API error:', e);
    return null;
  }
}

// Parse DWD pollen for today
async function fetchAndParseDWDPollen(lat, lon) {
  const dwdData = await fetchDWDPollen(lat, lon);
  
  if (!dwdData) {
    return { level: null, types: ['Keine Daten verfügbar'], source: 'dwd' };
  }
  
  const today = dwdData.data.today;
  
  // Find max value and dominant types
  const sorted = Object.entries(today).sort(([, a], [, b]) => b - a);
  const domTypes = sorted
    .filter(([, v]) => v > 0)
    .slice(0, 5)  // Show up to 5 types to include more variety
    .map(([k]) => DWD_POLLEN_NAMES[k] || k);
  
  const maxVal = sorted[0]?.[1] || 0;
  const level = getPollenLevelFromValue(maxVal);
  
  return {
    level,
    types: domTypes.length > 0 ? domTypes : ['Keine'],
    source: 'dwd',
    region: dwdData.region,
    partregion: dwdData.partregion,
    lastUpdate: dwdData.lastUpdate,
    allData: dwdData
  };
}

// Get forecast for multiple days
async function getDWDPollenForecast(lat, lon, days = 3) {
  const dwdData = await fetchDWDPollen(lat, lon);
  
  if (!dwdData) {
    return [];
  }
  
  const forecast = [];
  const today = new Date();
  
  // Today
  const todayData = dwdData.data.today;
  const todaySorted = Object.entries(todayData).sort(([, a], [, b]) => b - a);
  const todayMax = todaySorted[0]?.[1] || 0;
  forecast.push({
    date: getDateString(0),
    level: getPollenLevelFromValue(todayMax),
    types: todaySorted.filter(([, v]) => v > 0).slice(0, 2).map(([k]) => DWD_POLLEN_NAMES[k]),
    maxVal: todayMax,
    allPollen: todayData
  });
  
  // Tomorrow
  const tomorrowData = dwdData.data.tomorrow;
  const tomorrowSorted = Object.entries(tomorrowData).sort(([, a], [, b]) => b - a);
  const tomorrowMax = tomorrowSorted[0]?.[1] || 0;
  const tomorrow = new Date(today);
  tomorrow.setDate(tomorrow.getDate() + 1);
  forecast.push({
    date: getDateString(1),
    level: getPollenLevelFromValue(tomorrowMax),
    types: tomorrowSorted.filter(([, v]) => v > 0).slice(0, 2).map(([k]) => DWD_POLLEN_NAMES[k]),
    maxVal: tomorrowMax,
    allPollen: tomorrowData
  });
  
  // Day after tomorrow
  if (days >= 3) {
    const datData = dwdData.data.dayAfterTomorrow;
    const datSorted = Object.entries(datData).sort(([, a], [, b]) => b - a);
    const datMax = datSorted[0]?.[1] || 0;
    const dat = new Date(today);
    dat.setDate(dat.getDate() + 2);
    forecast.push({
      date: getDateString(2),
      level: getPollenLevelFromValue(datMax),
      types: datSorted.filter(([, v]) => v > 0).slice(0, 2).map(([k]) => DWD_POLLEN_NAMES[k]),
      maxVal: datMax,
      allPollen: datData
    });
  }
  
  return forecast;
}
