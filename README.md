# Weather & Allergies — GitHub Pages Website

A modern, static website for displaying current weather data and pollen information. Hosted on **GitHub Pages** — completely free and without a backend server.

## Features

- **Modern UI**: Glassmorphism design with Dark Mode (responsive)
- **Weather**: Current data + 7-16 day forecast via **Open-Meteo** (free, CORS-friendly, no API key needed)
- **Pollen / Allergies**: **DWD** data for Germany plus **Open-Meteo** for Europe (both free, no API key needed)
- **Favorites**: Save locations with ☆ and switch between them with one tap (stored in the browser's localStorage)
- **Location Search & Geolocation**: Geocoding via **Geoapify** (free, API key with domain restriction)
- **Geolocation**: Browser geolocation with reverse geocoding (displays city names)
- **Forecast Modal**: Clickable weather forecast with temperature and weather description
- **German UI**: All website texts and weather descriptions in German

## Setup

### 1. Create Geoapify API Key

1. Go to [geoapify.com](https://geoapify.com) and sign up (free)
2. Create a new API key
3. **Important**: Set restrictions:
   - Go to **API Keys** → your key → **Restrict to domain/origin**
   - Add your GitHub Pages URL: `https://<your-username>.github.io`
   - Save the changes
4. Copy the API key
5. Open `js/app.js` and replace the `GEOAPIFY_API_KEY`:
   ```javascript
   const GEOAPIFY_API_KEY = 'your-api-key-here';
   ```

### 2. Clone & Push Repository

```bash
git clone <your-repo-url>
cd WeatherAndAllergies
git add .
git commit -m "Add Geoapify API key"
git push origin main
```

### 3. Enable GitHub Pages

1. In your GitHub repository, go to **Settings** → **Pages**
2. Configure:
   - **Source**: `Deploy from a branch`
   - **Branch**: `main` 
   - **Folder**: `/ (root)`
   - Click **Save**
3. After ~1–2 minutes, your site will be live at:
   ```
   https://<username>.github.io/<repo-name>/
   ```

## Local Testing

```bash
cd WeatherAndAllergies
python3 -m http.server 8000
# Then open http://localhost:8000 in your browser
```

The site is fully static, including the DWD pollen data (see below). Locally, DWD data is only as fresh as your last `git pull`.

## DWD Pollen Data (GitHub Actions)

The Deutscher Wetterdienst (DWD) publishes pollen forecasts for Germany at
`https://opendata.dwd.de/climate_environment/health/alerts/s31fg.json`. That endpoint sends no CORS headers, so the browser can't load it directly.

Instead, the workflow `.github/workflows/fetch-dwd-pollen.yml` downloads it twice a day (06:00 and 17:00 UTC, after DWD's updates) and commits it as `data/dwd-pollen.json`. GitHub Pages serves that file from the same origin as the app. No server or proxy is needed.

- Trigger a refresh manually: **Actions** → **Fetch DWD Pollen Data** → **Run workflow**
- The workflow needs write access to the repository (`permissions: contents: write`)
- Because of these bot commits, run `git pull --rebase` before pushing

## Mock Mode (Testing)

Mock mode allows you to test the app with predefined weather and pollen data without needing live API calls. Useful for testing different scenarios locally.

### Enable Mock Mode

Choose one of these methods:

**Option 1: URL Parameter**
```
http://localhost:8000/?mock=true
```

**Option 2: Browser Console**
```javascript
localStorage.setItem('useMockAPI', 'true');
// Reload the page
```

### Available Scenarios

The app comes with 4 pre-built test scenarios:

| Scenario | Weather | Temp | Pollen Level | Use Case |
|----------|---------|------|--------------|----------|
| `spring_high_pollen` | Clear (0°C) | 18°C | **High** (birch, grass) | Test high pollen alerts |
| `winter_low_pollen` | Rainy (61°C) | 5°C | **Low** | Test minimal pollen display |
| `stormy_moderate_pollen` | Thunderstorm (95°C) | 12°C | **Moderate** | Test storm + moderate pollen |
| `extreme_pollen` | Cloudy (2°C) | 22°C | **Very High** (all types) | Test worst-case scenario |

### Debug Commands

When mock mode is enabled, use these commands in the browser console:

```javascript
// Show all available scenarios
debugApp.scenarios()

// Switch to a specific scenario (instantly reloads data)
debugApp.switchScenario('winter_low_pollen')

// Check current mock status
debugApp.status()

// View current mock data as JSON
debugApp.data()

// Enable/disable mock mode
debugApp.enableMock()
debugApp.disableMock()

// Show help
debugApp.help()
```

### Customizing Mock Data

Edit mock scenarios in `js/mock-data.js`:

```javascript
const MOCK_SCENARIOS = {
  spring_high_pollen: {
    weather: {
      current_weather: {
        weathercode: 0,        // See WEATHER_CODES in data.js
        temperature: 18,
        windspeed: 12,
        winddirection: 45
      }
    },
    pollen: {
      hourly: {
        alder_pollen: Array(24).fill(0, 0, 12).concat(Array(12).fill(45)),
        birch_pollen: Array(24).fill(0, 0, 12).concat(Array(12).fill(120)),
        // ... more pollen types
        european_aqi: Array(24).fill(null, 0, 18).concat([45, 48, 50, 52, 50, 48])
      }
    }
  }
}
```

To add a new scenario, just add a new object to `MOCK_SCENARIOS` with the same structure.

## API Details

### DWD Pollen (Germany)
- **URL**: `data/dwd-pollen.json`, a copy of the DWD feed refreshed by GitHub Actions (see above)
- **Advantages**:
  - ✓ 8 pollen types (includes **Hazelnut, Ash, Rye**)
  - ✓ Regional data for 18 German regions
- **Limitations**: Germany only (used for locations inside Germany), 3 days (today, tomorrow, the day after)
- **Documentation**: https://www.dwd.de

### Open-Meteo (Weather)

- **URL**: https://api.open-meteo.com/v1/forecast
- **Advantages**:
  - ✓ Free, unlimited
  - ✓ No API key needed
  - ✓ CORS enabled
  - ✓ Full support for German cities
- **Documentation**: https://open-meteo.com/en/docs

### Open-Meteo (Pollen / Allergies)

- **URL**: https://air-quality-api.open-meteo.com/v1/air-quality
- **Advantages**:
  - ✓ Free, unlimited
  - ✓ No API key needed
  - ✓ CORS enabled
  - ✓ Pollen forecasts for 6 allergen types (alder, birch, grass, mugwort, olive, ragweed)
- **Limitations**: Europe only, about 3 days of pollen values. Outside Europe the app shows that no pollen data is available.
- **Documentation**: https://open-meteo.com/en/docs/air-quality-api

### Geoapify (Geocoding & Reverse Geocoding)

- **Function**: Geocoding for location search + reverse geocoding (coordinates → city names)
- **Advantages**: Free tier with 3,000 requests/day, CORS enabled, domain restriction available
- **Documentation**: https://geoapify.com/api/geocoding-api

## Project Structure

```
.
├── index.html          # Main HTML
├── css/
│   └── style.css       # Glassmorphism design
├── js/
│   └── app.js          # Logic (API calls, DOM manipulation)
├── README.md           # This file
├── .gitignore          # Git ignore rules
└── LICENSE             # MIT (optional)
```

## Technology Stack

### Frontend
- **HTML5**: Semantic markup for structure
- **CSS3**: Custom CSS with CSS variables for theming, glassmorphism effects, responsive design with media queries
- **Vanilla JavaScript (ES6+)**: No frameworks, no build tools required
  - Fetch API for HTTP requests
  - DOM manipulation and event handling
  - Async/await for clean asynchronous code
  - Browser Geolocation API for location detection

### APIs (All Free & CORS-Enabled)
- **Open-Meteo**: Weather forecasts and air quality/pollen data
  - Current weather observations
  - 7-16 day weather forecasts
  - Hourly pollen concentrations for 6 allergen types
- **Geoapify**: Geocoding and reverse geocoding
  - Forward geocoding (search by location name)
  - Reverse geocoding (coordinates → city names)

### Hosting
- **GitHub Pages**: Free static site hosting directly from git repository
  - No backend server needed
  - Automatic HTTPS
  - Built-in CI/CD via GitHub Actions

### Design Patterns
- **Glassmorphism**: Frosted glass effect with backdrop blur and semi-transparent backgrounds
- **Responsive Design**: Mobile-first approach with breakpoints for tablets/desktops
- **Client-Side Only**: All data fetching and processing happens in the browser

### Browser Support
- Modern browsers with ES6 support (Chrome, Firefox, Safari, Edge)
- Requires browser Geolocation API support
- Requires Fetch API support

## Customization & Extensions

### Add More Pollen Types
Edit the `getPollenFallback()` function in `js/app.js`:

```javascript
types=['Ambrosia', 'Birch', 'Grass', 'Ragweed', ...];
```

### Change Language
All German texts are in HTML and JS. Simply find and replace.

### Customize Colors
All CSS variables are defined at the top of `css/style.css` (e.g., `--accent`, `--bg1`).

## Troubleshooting

**Q: "Unauthorized" error with Geoapify on GitHub Pages?**
- A: Make sure your API key is restricted to your GitHub Pages domain in the Geoapify console. Wait 1–2 minutes after saving for changes to propagate.

**Q: Location search not working?**
- A: Verify your Geoapify API key is valid and you haven't exceeded your quota (free tier: 3,000 requests/day).

**Q: CORS errors?**
- A: Open-Meteo and Geoapify have CORS enabled. If using a custom endpoint, consider a CORS proxy (not recommended for production).

## License

This template is open source (MIT). Use it freely for your projects!

---

**Questions?** Feel free to open a GitHub issue or expand this README.

