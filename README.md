# Eastern Express — Winter Journey from Ankara to Kars

[![Live Demo](https://img.shields.io/badge/Live_Demo-eastern--express.vercel.app-d99b43?style=for-the-badge&logo=vercel&logoColor=white)](https://eastern-express.vercel.app)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue?style=for-the-badge)](./LICENSE)
[![React 19](https://img.shields.io/badge/React-19-61dafb?style=for-the-badge&logo=react&logoColor=0b111a)](https://react.dev)
[![Three.js](https://img.shields.io/badge/Three.js-3D_Cabin-000000?style=for-the-badge&logo=threedotjs&logoColor=white)](https://threejs.org)

An interactive, bilingual (`EN` / `TR`) winter scrollytelling web experience tracing Turkey's iconic **Eastern Express (*Doğu Ekspresi*)** — 1,310 km across six snowbound Anatolian stations from Ankara to Kars.

> **Try it on your own device:** **[https://eastern-express.vercel.app](https://eastern-express.vercel.app)**
> Scroll through the 26-hour winter rail corridor on desktop or mobile, turn on the synthesized rail soundscape, switch languages on the fly, and click **"Look out window"** on any postcard to step inside the 3D sleeper compartment.

---

## About This Project

This is a **hobby project** built for fun and creative exploration — combining scrollytelling, cartographic animation, procedural Web Audio, and a 3D sleeper-cabin vignette to capture the slow, atmospheric rhythm of riding the *Doğu Ekspresi* across winter Anatolia.

---

## Preview

### Scrollytelling Route, Live Telemetry & Postcards
Scroll smoothly from Ankara Historic Station to Kars Terminus as the pinned Anatolian vector map draws the railway spline, updates live distance, altitude, winter clock, and outside temperature, and transitions atmospheric palettes and snowfall intensity along the climb.

![Eastern Express scrollytelling route map, elevation telemetry, and winter postcards](./gifs/Eastern1.gif)

### Interactive 3D Sleeper Compartment & Frost Wiping
Click **"Look out window"** on any station postcard to enter a wood-paneled Three.js sleeper car. Drag to look around the cabin, toggle the warm bedside lamp, and sweep across the frosted window glass to clear the winter condensation.

![Interactive 3D sleeper train compartment with window frost wiping and cabin lamp](./gifs/Eastern2.gif)

---

## Highlights & Features

- **Six Anatolian Railway Chapters (1,310 km · 26 Hours):** Ankara → Kayseri → Sivas → Erzincan → Erzurum → Kars, climbing up to 1,890 m.
- **Pinned Vector Map & Live Telemetry:** Scroll-scrubbed SVG railway path with an articulated 3-car locomotive marker, interactive station jump pins, live distance (`km`), elevation (`m`), winter clock, outside temperature, and filling elevation profile.
- **Interactive 3D Sleeper Cabin (`Three.js`):** Look around the compartment, toggle the cabin lamp, and wipe frost off the window to view each stop's winter vista.
- **Bilingual (`EN` Default + Instant `TR`):** Top-right global `EN | TR` switcher plus individual **"Türkçeye Çevir" / "Show Original"** toggles on every station postcard.
- **Procedural Web Audio Soundscape:** Synthesized rail clatter, wind, and per-station ambient cues generated entirely with the Web Audio API (zero external audio files).
- **Dynamic Winter Atmosphere:** Elevation-scaled 2D Canvas snowfall (`SnowCanvas`), 26-hour celestial sky, tunnel transitions, and smooth per-stop color palettes.
- **Terminus Passport:** Collect arrival stamps along the journey and download a commemorative SVG ticket upon reaching Kars.
- **Keyboard & Accessibility Support:** Smooth `↑` / `↓` arrow gliding, `J` / `K` station jumping, responsive desktop split-screen and mobile sticky HUD layouts, and `prefers-reduced-motion` support.

---

## Tech Stack

| Layer | Technologies |
| :--- | :--- |
| **Core** | React 19, TypeScript 5.7, Vite 6, Tailwind CSS v4 |
| **Motion & Scroll** | GSAP (`ScrollTrigger` + `Flip`), Lenis smooth scrolling |
| **3D & Canvas** | Three.js (3D sleeper compartment), HTML5 2D Canvas (snowfall & frost wiping) |
| **Audio** | Procedural Web Audio API soundscape |
| **Testing & Deploy** | Playwright E2E tests, Docker + Nginx, Vercel |

---

## Running Locally

### Prerequisites
- Node.js 20+ (24 recommended)
- npm

### Development

```bash
git clone https://github.com/Uygarkilic53/eastern-express.git
cd eastern-express
npm install
npm run dev
```

### Build & Tests

```bash
# Type-check and build production bundle
npm run build

# Preview production build locally
npm run preview

# Run Playwright E2E test suite
npm run test:e2e
```

### Docker (Optional)

```bash
docker build -t eastern-express .
docker run -p 8080:80 eastern-express
```

---

## License

This project is open source and available under the [MIT License](./LICENSE).
