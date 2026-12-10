# Yash Wardhan — Portfolio

A scroll-driven 3D engineering portfolio. One persistent Three.js canvas sits behind
native HTML; the camera walks past ten architectural "stations", one per chapter.

Next.js (App Router) · TypeScript · React Three Fiber · Drei · GSAP ScrollTrigger ·
Framer Motion · Tailwind CSS · Lucide.

```bash
npm install
npm run dev      # http://localhost:3000
npm run build
```

## Before publishing

All copy lives in `src/content/site.ts`. A `null` there renders as "to be confirmed"
on the page; search the file for `CONFIRM` to find drafted copy that needs checking.

- [ ] Experience: role titles, dates, locations, measurable achievements
- [ ] Education: dates; certification issuer and credential URL
- [ ] Projects: screenshots in `public/projects/`, repo and live URLs, and a review of
      the architecture / challenge copy
- [ ] Architecture: check the Progace components and technologies
- [ ] `public/resume.pdf` (every Resume button points at it)
- [ ] `profile.linkedin` once the URL is verified (the link appears automatically)

## How it fits together

| Path | Role |
| --- | --- |
| `src/content/site.ts` | Every fact and sentence on the site |
| `src/lib/chapters.ts` | Chapter order and labels |
| `src/lib/scene-store.ts` | Mutable DOM → WebGL bridge (scroll, pointer, selections) |
| `src/components/layout/ScrollController.tsx` | Scroll position → chapter progress (ScrollTrigger) |
| `src/components/layout/CanvasMount.tsx` | Lazy-loads the scene; static backdrop if WebGL is missing |
| `src/components/canvas/CameraRig.tsx` | Camera keyframes per chapter, damping, lens shift, key light |
| `src/components/canvas/scenes/*` | One 3D station per chapter |
| `src/components/sections/*` | One HTML section per chapter |

The 3D is procedural (scaled shared primitives, instancing for repeated parts), so
there are no model files to download. Only stations near the camera are drawn.

## Contact form

The form posts to Netlify Forms (declared in `public/__forms.html`). On any host where
that endpoint does not exist, including local dev, it opens the visitor's mail client
with the message filled in.

## The ride (default background)

The site is a ride on the real map: satellite imagery and OpenStreetMap buildings in
3D, drawn with MapLibre GL. Scrolling drives a 3D auto-rickshaw along real streets,
one stop per chapter, while the day passes from sunrise (Intro) to night (Close).
It starts in Patna (Bihar Museum, Gandhi Maidan), drives to Patna airport, flies to
Pune and continues across Pune: Progreva in Baner (Experience), Balewadi, Hinjewadi,
the Science Park and Morya Gosavi temple in Chinchwad, D. Y. Patil in Akurdi (Education),
Nigdi and Durga Tekdi.

- On opening, a cartoon developer drives a 3D auto (toon-shaded three.js, laptop of code
  on the back seat) while the page counts 0 → 100 as the map loads, offers litti chokha,
  then speeds off into the site (`src/components/layout/Boarding.tsx` and
  `boarding-scene.ts`; it waits for the map's first frame, at most 8 s, and has a Skip button).
- Each chapter is a card beside its stop; cards alternate sides (`side` in
  `src/lib/chapters.ts`) and the camera frames the stop on the other side.
- After each card comes an open stretch of road (`[data-drive]`, `src/components/ui/Road.tsx`).
  Scrolling through it drives to the next stop.
- The ride panel (top right) shows the auto's live state (parked, on the road, boarding,
  in the air), what the driver says, and the stages to the next stop: for Pune, auto to
  Patna Airport, the flight (as a boarding pass), then an auto from Pune Airport.
- Stops along a drive, like a real auto driver: litti chokha in Patna, vada pav in Pune,
  each with a shout-out bubble on the map (`CALL_OUT` in `ride-talk.ts`), and a stop at the
  D. Y. Patil gate before Education, where the campus (from OpenStreetMap, saved to
  `public/map/campus.json`) lights up. All set in `BREAKS` and `CAMPUS` in `scripts/build-ride.mjs`.
- The route bar at the bottom is the chapter navigation; the header shows the in-ride
  clock, the city and the current stop.

| Path | Role |
| --- | --- |
| `scripts/build-ride.mjs` | Stops and airports; fetches street routes from OSRM. Run `npm run map:ride` after changing them |
| `public/map/ride.json`, `src/content/ride-summary.json` | Generated route data (full lines for the map, names and distances for the page) |
| `src/components/map/ride.ts` | Position, heading and travelled line along the ride |
| `src/components/map/RealMap.tsx` | The map, the auto (three.js inside MapLibre), the plane, pins, camera and time of day |
| `src/content/places.ts` (`realPlaces`) | How the camera frames each stop: `zoom`, `pitch`, `bearing` |
| `src/components/layout/RideHud.tsx` | The ride panel: auto/plane state, driver's bubble, stages, boarding pass |
| `src/content/ride-talk.ts` | What the drivers and the pilot say, per leg |
| `src/lib/daytime.ts` | Clock time and night amount along the ride |
| `src/components/layout/ScrollController.tsx` | Scroll → `progress` (chapter) and `trip` (position on the ride) |

Sources, all free and keyless: Esri World Imagery, OpenFreeMap vector tiles, and routes
from OSRM over OpenStreetMap (built once, not called by visitors). Credits show in the
bottom-right corner. MapLibre's tile worker is copied to `public/vendor/` before `dev` and `build`.

The earlier miniature toy-map town is still there with `?world=town`.

Other backgrounds, per visit with `?world=patna` (the stylised Patna model) or
`?world=architecture`, or by default through `DEFAULT_WORLD` in `src/lib/world.ts`.
Rebuild the stylised Patna data with:

```bash
npm run map:patna            # uses .cache/osm-patna.json, downloads it if missing
npm run map:patna -- --refresh
```
