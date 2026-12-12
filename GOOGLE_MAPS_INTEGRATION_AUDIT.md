# ReadySphere — Google Maps API Integration Audit (Read-Only)

**Audit Date**: November 6, 2026  
**Auditor**: Antigravity Autonomous Verification Suite  
**Repository**: `C:\Users\zeesh\Design Project\teacher-s-choice-showcase`  
**Inspection Mode**: Strict Read-Only (Zero modifications, zero package installations, zero exposed secrets)

---

## 1. Executive Summary

This read-only audit investigated whether the **Google Maps API** (or any related Google Maps Platform service) is integrated into the **ReadySphere** codebase.

The inspection comprehensively analyzed `package.json`, lockfiles, environment configuration templates (`.env.example`, `.env.local`), application routes, simulation canvases, and campus mapping components.

### Audit Summary

| Investigation Target | Status | Detail / Evidence |
| :--- | :---: | :--- |
| **Google Maps SDK Packages** | **NOT FOUND** | `@googlemaps/*`, `@react-google-maps/api`, `google-map-react` are completely absent from `package.json` and `package-lock.json`. |
| **Google Maps JavaScript APIs** | **NOT FOUND** | Zero calls to `google.maps`, `google.maps.Map`, `DirectionsService`, `Geocoder`, or `PlacesService`. |
| **Script Tags / CDN Embeds** | **NOT FOUND** | Zero references to `maps.googleapis.com` in `src/routes/__root.tsx` or application shells. (Only `fonts.googleapis.com` is used for Google Fonts). |
| **API Key Configuration** | **NOT CONFIGURED** | Zero references to any Google Maps API key (e.g. `VITE_GOOGLE_MAPS_API_KEY`) in `.env.example`, `.env.local`, or source code. |
| **Active Mapping Technology** | **CUSTOM SVG & CANVAS** | ReadySphere utilizes custom interactive SVG blueprints and 2D Canvas digital twins for campus layout and evacuation routing. |
| **Third-Party Map Packages** | **UNUSED LEAFLET** | `leaflet` (`^1.9.4`) and `@types/leaflet` (`^1.9.22`) are installed in `package.json` with CSS in `styles.css`, but are never imported or instantiated in any component. |

---

## 2. Exhaustive Search for Google Maps Identifiers

A full-codebase static scan was executed across all source files, configurations, scripts, and documentation for the following targets:

| Search Pattern | Target Service | Occurrences Found | File References |
| :--- | :--- | :---: | :--- |
| `@googlemaps` | Official Google Maps TypeScript / JS SDKs | **0** | None |
| `@react-google-maps/api` | React Wrapper for Google Maps | **0** | None |
| `google.maps` / `google.maps.Map` | Maps JavaScript API Core Objects | **0** | None |
| `Maps JavaScript API` | API documentation / script references | **0** | None |
| `DirectionsService` | Google Route Calculation Service | **0** | None |
| `Geocoder` | Google Address Geocoding Service | **0** | None |
| `PlacesService` | Google Places / POI Search Service | **0** | None |
| `maps.googleapis.com` | Google Maps Script / Embed / Tile URLs | **0** | None |
| `VITE_GOOGLE_MAPS_*` | Vite Client-Side Environment Variables | **0** | None |
| `GOOGLE_MAPS_API_KEY` | Common Platform Key Variable | **0** | None |

*Note on Google CDN references*: The only Google domain referenced in the codebase is `fonts.googleapis.com` and `fonts.gstatic.com` in [`src/routes/__root.tsx`](file:///c:/Users/zeesh/Design%20Project/teacher-s-choice-showcase/src/routes/__root.tsx#L97-L102), used exclusively for web typography (Manrope and Sora fonts).

---

## 3. Package & Environment Variable Inspection

### 3.1 Dependencies in `package.json`
Inspection of [`package.json`](file:///c:/Users/zeesh/Design%20Project/teacher-s-choice-showcase/package.json#L19-L75):
- **Google Maps Packages**: None.
- **Mapping Packages Present**:
  - `"leaflet": "^1.9.4"` (Line 60)
  - `"@types/leaflet": "^1.9.22"` (Line 53)
- **Status of Leaflet**:
  - [`src/styles.css`](file:///c:/Users/zeesh/Design%20Project/teacher-s-choice-showcase/src/styles.css#L1-L15) contains `@import "leaflet/dist/leaflet.css"` and styling selectors (`.leaflet-container`, `.leaflet-popup-content-wrapper`).
  - However, an AST and string audit of all `.ts` and `.tsx` files in `src/` confirmed that `leaflet` is **never imported** (`import ... from 'leaflet'`) and **never instantiated** (`L.map(...)`). It is an unreferenced dependency.

### 3.2 Environment Variables
Inspection of [`.env.example`](file:///c:/Users/zeesh/Design%20Project/teacher-s-choice-showcase/.env.example) and `.env.local`:
- **Defined Variables**:
  - `VITE_SUPABASE_URL`
  - `VITE_SUPABASE_PUBLISHABLE_KEY`
- **Google Maps API Key**:
  - **No variable exists**. Neither `.env.example`, `.env.local`, nor any build configuration contains a reference to a Google Maps API key or token.

---

## 4. Analysis of Existing Campus & Map Components

ReadySphere currently provides map, campus, and route visualization via **custom internal vector graphics and digital-twin simulation engines**:

### 4.1 Campus Floor Plan (`SchoolFloorPlan`)
- **File**: [`src/components/campus/school-floor-plan.tsx`](file:///c:/Users/zeesh/Design%20Project/teacher-s-choice-showcase/src/components/campus/school-floor-plan.tsx#L1-L100)
- **Technology**: **Native Interactive React SVG** (`<svg viewBox="0 0 580 320">`).
- **Description**: Models Alliance University's Central Campus layout:
  - Vector rooms (Gym, Cafeteria, Nurse's Station, Classrooms 301–309).
  - Exit doors (Door 1, Door 9, Door 15) with dynamic green/red status highlighting.
  - Animated evacuation paths drawn as dashed SVG paths (`<path strokeDasharray="5,3" className="animate-pulse" />`).
  - 10 virtual IoT sensor node coordinates overlaid with pulsing status indicators (MQ-2 smoke, DS18B20 temp, ADXL345 seismic, ultrasonic water level).
- **Google Maps Relation**: None. Built entirely with inline SVG elements without GIS tile layers.

### 4.2 Science Lab Fire Simulation Canvas
- **File**: [`src/components/simulation-engine/visual-canvases/science-lab-fire-canvas.tsx`](file:///c:/Users/zeesh/Design%20Project/teacher-s-choice-showcase/src/components/simulation-engine/visual-canvases/science-lab-fire-canvas.tsx)
- **Technology**: **HTML5 Canvas 2D** (`canvas.getContext("2d")`).
- **Description**: 1000 × 540 pixel coordinate space driven by [`FlowFieldGrid`](file:///c:/Users/zeesh/Design%20Project/teacher-s-choice-showcase/src/components/simulation-engine/flow-field.ts) with 50 × 27 cells. Computes Dijkstra distance gradients, models physical obstacles (benches, pillars, fume hoods), and steers 8 autonomous evacuee particles and a WASD player avatar.
- **Google Maps Relation**: None. Custom internal mathematical engine.

### 4.3 Navigational Graph Canvases
- **Files**:
  - `blocked-stairwell-canvas.tsx`: Graph node visualization with dynamic edge re-weighting.
  - `earthquake-classroom-canvas.tsx`: Interactive SVG classroom layout.
  - `campus-flood-canvas.tsx`: Topographic water level and sandbag barrier layout.
- **Google Maps Relation**: None. All are custom component views.

---

## 5. Google Maps Platform Service Checklist

| Service / API | Present in ReadySphere? | Details |
| :--- | :---: | :--- |
| **Maps JavaScript API** | **NO** | No SDK script or `@googlemaps/js-api-loader` installed. |
| **Maps Embed API** | **NO** | No `<iframe>` embedding Google Maps URLs. |
| **Maps Static API** | **NO** | No static satellite/roadmap PNG URLs from Google. |
| **Places API** | **NO** | Campus search and institution selection use local static arrays in `src/lib/data.ts` and `src/routes/onboarding.tsx`. |
| **Directions API** | **NO** | Evacuation routing is computed client-side using internal Dijkstra algorithms on localized indoor graph grids. |
| **Geocoding API** | **NO** | No address-to-coordinate or reverse-geocoding service. |

---

## 6. What Would Be Needed for Future Google Maps Integration

If Google Maps Platform integration is required in a future milestone (e.g., displaying external campus locations, regional disaster evacuation muster grounds, or citywide flood hazard overlays), the following additions would be necessary:

1. **Dependency Installation**:
   - Install official loader: `npm install @googlemaps/js-api-loader` (or `@react-google-maps/api`).
   - Install TypeScript definitions: `npm install -D @types/google.maps`.
2. **Environment Configuration**:
   - Define `VITE_GOOGLE_MAPS_API_KEY` in `.env.example` and `.env.local`.
   - Restrict the API key in Google Cloud Console by HTTP referrer (e.g., `http://localhost:*/*` and production domain).
3. **Component Architecture**:
   - Create a dedicated component (e.g., `src/components/campus/regional-disaster-map.tsx`).
   - Initialize Google Maps inside a React `useEffect` or loader hook, targeting a container `<div>`.
   - Add markers for regional shelters, hospital emergency centers, and municipal muster zones.
4. **Licensing & Billing**:
   - Set up a Google Cloud Platform project with billing enabled for Google Maps Platform.

---

## 7. Potential Risks and Architectural Considerations

1. **Indoor vs. Outdoor Mapping Disconnect**:
   - Google Maps excels at outdoor macro-geography (roads, building footprints, city routing).
   - ReadySphere’s current educational drills take place **indoors** (classrooms, chemistry laboratories, stairwells, and hallways).
   - Google Maps cannot replace ReadySphere's 2D continuous flow field (`flow-field.ts`) or sub-room obstacle avoidance, which require sub-meter CAD-level precision.
2. **Offline & Academic Resilience**:
   - ReadySphere currently runs 100% offline in client-side Guest Mode without external network dependencies.
   - Requiring a live Google Maps API key would make campus demonstration dependent on outbound internet access and valid Google Cloud quotas.
3. **Cost & Quotas**:
   - Dynamic map loads incur API consumption costs. An open-access school drill system could exhaust free tier quotas if not properly configured.

---

## 8. Audit Conclusion

Based on this exhaustive, read-only inspection of packages, lockfiles, environment configs, routing trees, and visual components:

```
╔══════════════════════════════════════════════════════════════════════════════╗
║                                                                              ║
║                      3. NOT INTEGRATED                                       ║
║                                                                              ║
║   The Google Maps API is NOT integrated into ReadySphere.                   ║
║                                                                              ║
║   • No Google Maps packages, SDKs, or scripts exist in the repository.       ║
║   • No Google Maps API key is configured or referenced.                      ║
║   • Campus maps are rendered via custom interactive SVG and Canvas 2D.       ║
║   • Leaflet is present as an unused package in package.json.                 ║
║                                                                              ║
╚══════════════════════════════════════════════════════════════════════════════╝
```

