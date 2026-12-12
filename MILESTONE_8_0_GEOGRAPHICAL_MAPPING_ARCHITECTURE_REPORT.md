# ReadySphere — Milestone 8.0: Advanced Geographical Mapping Architecture and Implementation Plan

**Planning & Architecture Milestone**  
**Evaluation Target**: Academic Evaluation & Production Roadmap  
**Repository**: `C:\Users\zeesh\Design Project\teacher-s-choice-showcase`  
**Git Branch**: `main` (commit preserved; zero destructive Git operations performed)  
**Status**: READ-ONLY ARCHITECTURAL DESIGN & PLANNING (Zero source code modified, zero packages installed, zero migrations applied)

---

## 1. Executive Summary

Milestone 8.0 establishes the architectural blueprint for integrating the **Google Maps Platform** into **ReadySphere** (Multi-Hazard Disaster Preparedness and Response Education System for Schools and Colleges).

ReadySphere currently features:
- A high-fidelity, client-side **Indoor Simulation Engine** (continuous 2D flow fields in [`flow-field.ts`](file:///c:/Users/zeesh/Design%20Project/teacher-s-choice-showcase/src/components/simulation-engine/flow-field.ts), particle crowd physics, and dynamic Dijkstra route recalculation).
- A **Campus Architectural Blueprint** ([`SchoolFloorPlan`](file:///c:/Users/zeesh/Design%20Project/teacher-s-choice-showcase/src/components/campus/school-floor-plan.tsx) rendered in native interactive SVG with 10 virtual IoT sensor node telemetry overlays).
- A 5-hazard curriculum across 40 lessons and an authenticated multi-institution tenant model.

### Core Architectural Objective
To add an **Outdoor Macro-Geographical Safety & Emergency Response System** that operates seamlessly in tandem with the indoor digital twin **without replacing, degrading, or destabilizing the existing indoor simulation engine**. 

```
┌─────────────────────────────────────────────────────────────────────────────┐
│                       READYSPHERE DUAL-TIER SPATIAL SYSTEM                  │
├──────────────────────────────────────┬──────────────────────────────────────┤
│      TIER 1: MICRO-SPATIAL (INDOOR)   │     TIER 2: MACRO-SPATIAL (OUTDOOR)  │
│      [EXISTING & PRESERVED]          │     [PROPOSED GOOGLE MAPS PLATFORM]  │
├──────────────────────────────────────┼──────────────────────────────────────┤
│ • Coordinate Space: Local Cartesian  │ • Coordinate Space: Global WGS-84    │
│   (0..1000 px, 50x27 grid cells)     │   (Latitude, Longitude in degrees)   │
│ • Precision: Sub-meter CAD accuracy  │ • Precision: Metric / Regional       │
│ • Engine: HTML5 Canvas 2D + SVG      │ • Engine: Google Maps JS via vis.gl  │
│ • Routing: Custom Dijkstra vector    │ • Routing: Google Routes API (Roads) │
│ • Features: Lab benches, fume hoods, │ • Features: Campus boundaries, gates,│
│   doorways, crowd jamming, avatar    │   muster grounds, hospitals, police, │
│   WASD steering, smoke diffusion.    │   fire stations, flood hazard layers │
└──────────────────────────────────────┴──────────────────────────────────────┘
                                  │
                                  ▼
           [INDOOR-TO-OUTDOOR EGRESS HAND-OFF INTERFACE]
           When students reach an exterior door during an indoor drill,
           the system smoothly transitions them to the outdoor geographical
           safety map to guide them to external muster grounds and shelters.
```

---

## 2. Existing Architecture Assessment

### 2.1 Current Stack & Routing
- **Framework & Runtime**: React 19, TypeScript 5.8, Vite 8.1, TanStack Router / TanStack Start, Nitro SSR.
- **Client Security & Context**: Isolated client-side guest sessions (`readysphere_guest_progress_v1` in `sessionStorage`) combined with Supabase Auth and single-institution database fallbacks ([`student-progress-context.tsx`](file:///c:/Users/zeesh/Design%20Project/teacher-s-choice-showcase/src/lib/student-progress-context.tsx)).
- **Routes Structure**:
  - `/` — Landing Hero & Entry
  - `/student/*` — Student Dashboard, Modules, Learn (40 lessons), Simulations (12 scenarios), Profile, Progress
  - `/teacher/*` — Analytics, Scenarios, Assignments, Student Registry
  - `/admin/*` — Platform Administration
  - `/onboarding` — Multi-step Institutional Registration

### 2.2 Existing Spatial Components
1. **`SchoolFloorPlan` ([`src/components/campus/school-floor-plan.tsx`](file:///c:/Users/zeesh/Design%20Project/teacher-s-choice-showcase/src/components/campus/school-floor-plan.tsx))**:
   - Native SVG blueprint of Alliance University's Central Campus (Anekal, Bengaluru).
   - Renders Gym, Cafeteria, Classrooms 301–309, Nurse station, Exit doors 1, 9, 15, and 10 virtual IoT sensor node coordinates.
2. **`ScienceLabFireCanvas` ([`src/components/simulation-engine/visual-canvases/science-lab-fire-canvas.tsx`](file:///c:/Users/zeesh/Design%20Project/teacher-s-choice-showcase/src/components/simulation-engine/visual-canvases/science-lab-fire-canvas.tsx))**:
   - Full 2D continuous flow-field navigation on a 1000 × 540 canvas.
   - Dynamic Dijkstra shortest-path calculations, reagent bench obstacles, autonomous evacuee particles, and player avatar WASD steering.
3. **Graph & Layout Canvases**:
   - `blocked-stairwell-canvas.tsx`, `earthquake-classroom-canvas.tsx`, `campus-flood-canvas.tsx`.

### 2.3 Existing Multi-Institution Database Schema
The prepared migration script `supabase/migrations/20261102000001_multi_institution_architecture.sql` defines:
- `public.institutions` (`id`, `name`, `institution_type`, `country`, `state_region`, `city`, `address`, `verification_status`).
- `public.campuses` (`id`, `institution_id`, `name`, `address`, `latitude`, `longitude`).
- `public.campus_buildings`, `public.building_floors`, and `public.floor_rooms`.

**Finding**: The prepared schema already provides `latitude` and `longitude` fields on `public.campuses`. Milestone 8.0 will build directly upon this foundation to introduce campus boundaries, exterior facilities, emergency services, and regional hazard overlays.

---

## 3. Proposed Geographical Safety Architecture

### 3.1 Five Functional Pillars

```mermaid
flowchart TD
    subgraph P1 ["Pillar 1: Global Discovery"]
        GD1[Country / State / City Filter] --> GD2[Institution & University Index]
        GD2 --> GD3[Geographical Campus Pins]
    end

    subgraph P2 ["Pillar 2: Campus Outdoor Mapping"]
        CM1[Google Maps Roadmap / Satellite] --> CM2[GeoJSON Campus Boundary Polygons]
        CM2 --> CM3[Building Entrances & Assembly Muster Points]
    end

    subgraph P3 ["Pillar 3: Emergency Facility Discovery"]
        EF1[Places API New: searchNearby] --> EF2[Hospitals & Trauma Centers]
        EF1 --> EF3[Fire Stations & Rescue Posts]
        EF1 --> EF4[Police Stations & Safe Shelters]
        EF2 & EF3 & EF4 --> EF5[Routes API: Walking / Driving Egress Directions]
    end

    subgraph P4 ["Pillar 4: Regional Hazard Overlays"]
        HZ1[NDMA / IMD / USGS Verified Datasets] --> HZ2[Flood Inundation GeoJSON]
        HZ1 --> HZ3[Cyclone Warning Cones]
        HZ1 --> HZ4[Seismic Risk Zones]
        HZ1 --> HZ5[Campus Emergency Perimeters]
    end

    subgraph P5 ["Pillar 5: Indoor-to-Outdoor Egress Hand-off"]
        IN1[Indoor 2D Canvas Drill Complete] --> IN2[Exit Door Reached]
        IN2 --> IN3[Prompt: Navigate to Assembly Ground]
        IN3 --> CM3
    end

    P1 --> P2
    P2 --> P3
    P2 --> P4
    P5 --> P2
```

1. **Global Geographical Discovery**:
   - Hierarchical geographic navigation: Country $\to$ State/Region $\to$ City $\to$ Educational Institution.
   - Global interactive map clustering markers for all registered universities, colleges, and schools.
   - Institution directory filtering by verification status (`verified`, `pending`) and institution type (`university`, `college`, `school`).
2. **Campus Outdoor Mapping**:
   - Multi-mode Google Maps view (Standard Vector Roadmap, Hybrid Satellite Imagery, Terrain View).
   - High-precision GeoJSON polygon boundary defining the campus perimeter.
   - Color-coded pins for campus buildings, entry/exit security gates, and institution-defined **Primary & Secondary Assembly Muster Areas**.
3. **Emergency Facility Discovery**:
   - Automated spatial discovery of vital life-safety infrastructure within a 5 km / 10 km radius of the campus center point.
   - Facilities queried: General Hospitals, Trauma Centers, Fire Stations, Police Stations, and Red Cross / Civil Defense Shelters.
   - Comprehensive card view displaying distance, operating hours, emergency telephone numbers, and one-click pedestrian/vehicular route calculations via Google Routes API.
4. **Regional Hazard Overlays**:
   - Verified GeoJSON layers rendered directly onto Google Maps:
     - Flood inundation floodway risk perimeters (sourced from CWC / NDMA).
     - Cyclone path cones and coastal storm surge advisory buffers (sourced from IMD).
     - Seismic hazard zonation (Bureau of Indian Standards IS 1893 seismic zones II–V).
     - Campus-reported active incident exclusion zones (e.g., localized chemical spill or fire perimeter).
5. **Indoor-to-Outdoor Egress Hand-off**:
   - Bridges the gap between the classroom drill and community evacuation.
   - Upon completing the indoor evacuation in `ScienceLabFireCanvas` (reaching Exterior Door 1 or Stairwell B exit), the completion debrief modal surfaces a clear CTA: *"Proceed to External Campus Muster Area"*.
   - Clicking transitions the student directly to the outdoor campus map with their exit location highlighted and a walking path leading to the Central Athletic Field Muster Point.

---

## 4. Component and Route Design

### 4.1 Route Architecture
To protect existing academic routes, the geographical mapping capabilities are introduced via three clean, non-conflicting routes:

| Route Path | Route File | Purpose | Access Control |
| :--- | :--- | :--- | :--- |
| **`/explore`** | `src/routes/explore.tsx` | Global discovery of registered institutions, universities, and disaster preparedness ratings across regions. | Public / Guest |
| **`/student/campus-map`** | `src/routes/student.campus-map.tsx` | Outdoor campus safety map, assembly grounds, nearby hospitals, and regional hazard overlays. | Student & Guest |
| **`/admin/campus-boundaries`** | `src/routes/admin.campus-boundaries.tsx` | Administrative polygon drawing tool for campus borders, gates, assembly points, and hazard layer ingestion. | Institution Admin |

### 4.2 React Component Hierarchy (`@vis.gl/react-google-maps`)

In compliance with official Google Maps Platform guidelines for React, the architecture utilizes `@vis.gl/react-google-maps` (rejecting obsolete packages like `google-map-react` or `@react-google-maps/api`).

```
<APIProvider> (src/components/maps/maps-provider.tsx)
  │  ├── apiKey={import.meta.env.VITE_GOOGLE_MAPS_API_KEY}
  │  ├── language="en"
  │  ├── region="IN"
  │  └── internalUsageAttributionIds={["gmp_git_agentskills_v1"]}
  │
  └── <CampusOutdoorWorkspace> (src/components/maps/campus-outdoor-workspace.tsx)
        ├── <MapControlsHeader> (Search, satellite/roadmap toggle, hazard filter)
        │
        ├── <MapContainer>
        │     └── <Map> (mapId="READYSPHERE_CAMPUS_MAP", minZoom=10, maxZoom=20)
        │           ├── <CampusBoundaryPolygon /> (GeoJSON perimeter rendering)
        │           │
        │           ├── <AdvancedMarker /> [Campus Gates & Entrances]
        │           │     └── <PinElement glyph="🚪" background="#10b981" />
        │           │
        │           ├── <AdvancedMarker /> [Assembly Muster Grounds]
        │           │     └── <PinElement glyph="🚩" background="#3b82f6" />
        │           │
        │           ├── <EmergencyFacilityMarkers /> [Hospitals, Fire, Police]
        │           │     └── <PinElement glyph="🏥" background="#ef4444" />
        │           │
        │           ├── <HazardGeoJsonLayers /> [Flood, Cyclone, Seismic]
        │           │
        │           └── <RoutesPolylineRenderer /> [Walking Path to Shelter]
        │
        ├── <EmergencyFacilitiesSidebar> (Nearby hospitals, contact info, ETAs)
        └── <HazardLegendDrawer> (Layer metadata, issuance dates, official sources)
```

### 4.3 Component Specifications

1. **`MapsProvider`**:
   - Central wrapper injecting Google Maps JavaScript API.
   - Automatically handles loading states, error boundaries, and offline fallbacks.
2. **`CampusOutdoorMap`**:
   - Wraps the `<Map>` component with mandatory `mapId="READYSPHERE_CAMPUS_MAP"`.
   - Binds click and camera change listeners using `useMap()`.
3. **`EmergencyFacilityLocator`**:
   - Leverages `useMapsLibrary('places')` and the modern `Place` class (`searchNearby`).
   - Uses strict field masks (`id`, `displayName`, `location`, `formattedAddress`, `nationalPhoneNumber`, `regularOpeningHours`) to prevent unnecessary billing charges.
4. **`OutdoorEgressRoute`**:
   - Leverages `useMapsLibrary('routes')` and `Route.computeRoutes()`.
   - Renders polyline and step-by-step pedestrian directions from campus gates to the nearest verified trauma center.

---

## 5. Database Schema & Tenant Isolation Design

The geographical data model extends the prepared multi-institution schema (`20261102000001`) with four additive tables.

```
┌────────────────────────┐         ┌──────────────────────────────┐
│  public.institutions   │1       *│     public.campuses          │
│  (Existing Migration)  ├─────────┤     (Existing Migration)     │
└────────────────────────┘         └──────────────┬───────────────┘
                                                  │1
                   ┌──────────────────────────────┼──────────────────────────────┐
                   │1                            *│                             *│
┌──────────────────┴─────────────┐ ┌──────────────┴───────────────┐ ┌────────────┴─────────────────┐
│ public.campus_geography        │ │ public.campus_assembly_points │ │ public.campus_facility_markers │
│ - boundary_geojson (Polygon)   │ │ - name (Central Field)       │ │ - facility_type (gate, hydrant)│
│ - center_lat, center_lng       │ │ - latitude, longitude        │ │ - latitude, longitude          │
│ - verification_status          │ │ - capacity, is_primary       │ │ - is_emergency_access          │
└────────────────────────────────┘ └──────────────────────────────┘ └──────────────────────────────┘
```

### 5.1 SQL Schema Extension (Planned for Migration 8.1)

```sql
-- ============================================================================
-- TABLE: campus_geography (Boundary Polygons & Spatial Centroids)
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.campus_geography (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  campus_id UUID NOT NULL REFERENCES public.campuses(id) ON DELETE CASCADE,
  boundary_geojson JSONB NOT NULL,
  center_latitude DOUBLE PRECISION NOT NULL,
  center_longitude DOUBLE PRECISION NOT NULL,
  default_zoom INTEGER NOT NULL DEFAULT 16,
  verification_status public.verification_status NOT NULL DEFAULT 'pending',
  verified_at TIMESTAMPTZ,
  verified_by UUID REFERENCES auth.users(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT uq_campus_geography UNIQUE (campus_id)
);

CREATE INDEX IF NOT EXISTS idx_campus_geography_coords 
  ON public.campus_geography(center_latitude, center_longitude);

-- ============================================================================
-- TABLE: campus_assembly_points (Designated Exterior Muster Grounds)
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.campus_assembly_points (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  campus_id UUID NOT NULL REFERENCES public.campuses(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  code TEXT,
  latitude DOUBLE PRECISION NOT NULL,
  longitude DOUBLE PRECISION NOT NULL,
  capacity INTEGER DEFAULT 500,
  is_primary BOOLEAN NOT NULL DEFAULT false,
  surface_type TEXT DEFAULT 'grass_field', -- grass_field, paved, open_parking
  notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_campus_assembly_campus 
  ON public.campus_assembly_points(campus_id);

-- ============================================================================
-- TABLE: campus_facility_markers (Gates, Fire Hydrants, First Aid Posts)
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.campus_facility_markers (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  campus_id UUID NOT NULL REFERENCES public.campuses(id) ON DELETE CASCADE,
  facility_type TEXT NOT NULL, -- 'security_gate', 'emergency_exit', 'hydrant', 'aed'
  name TEXT NOT NULL,
  latitude DOUBLE PRECISION NOT NULL,
  longitude DOUBLE PRECISION NOT NULL,
  is_emergency_vehicle_accessible BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ============================================================================
-- TABLE: regional_hazard_layers (Verified Government & Met GeoJSON)
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.regional_hazard_layers (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  hazard_type TEXT NOT NULL, -- 'flood_inundation', 'cyclone_track', 'seismic_zone'
  title TEXT NOT NULL,
  source_agency TEXT NOT NULL, -- 'NDMA India', 'IMD', 'USGS', 'CWC'
  issuance_timestamp TIMESTAMPTZ NOT NULL,
  valid_until TIMESTAMPTZ,
  severity_level TEXT NOT NULL, -- 'advisory', 'warning', 'critical'
  geojson_data JSONB NOT NULL,
  bounding_box JSONB, -- [minLng, minLat, maxLng, maxLat]
  is_official_verified BOOLEAN NOT NULL DEFAULT true,
  attribution_text TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_hazard_layers_type 
  ON public.regional_hazard_layers(hazard_type);
```

### 5.2 Tenant-Aware Row Level Security (RLS) Policies
1. **Public/Student Discovery**:
   - `campus_geography`, `campus_assembly_points`, and `campus_facility_markers` are readable (`SELECT`) by any active user or student enrolled in the institution (`institution_memberships`), and readable by guests in demo mode for demonstration campuses (e.g. Alliance University).
2. **Administrative Mutation Guard**:
   - Inserts, Updates, and Deletes are restricted to users with `role = 'institution_admin'` for their specific institution:
     ```sql
     CREATE POLICY "Admins manage their campus geography"
       ON public.campus_geography FOR ALL
       USING (
         EXISTS (
           SELECT 1 FROM public.institution_memberships m
           JOIN public.campuses c ON c.institution_id = m.institution_id
           WHERE m.user_id = auth.uid()
             AND m.role = 'institution_admin'
             AND m.status = 'active'
             AND c.id = campus_geography.campus_id
         )
       );
     ```
3. **Verified Hazard Layers**:
   - Read-only for all students and public visitors.
   - Insert/Update restricted to global platform administrators (`profiles.role = 'admin'`).

---

## 6. Google Maps Platform API Selection & Governance

In strict alignment with the Google Maps Platform skill guidelines, all proposed APIs are modern, supported products:

| API / Service | Modern Standard Implementation | Deprecated Legacy Alternative (REJECTED) |
| :--- | :--- | :--- |
| **Map Rendering** | `@vis.gl/react-google-maps` `<Map mapId="..." />` | `google-map-react`, `@react-google-maps/api` |
| **Markers & Pins** | `AdvancedMarkerElement` + `<PinElement>` | `google.maps.Marker` (Deprecated Feb 2024) |
| **Emergency Places** | Places API (New): `Place.searchNearby()` | `PlacesService.nearbySearch()` (Disabled March 2025) |
| **Location Search** | `PlaceAutocompleteElement` (mounted imperatively) | `google.maps.places.Autocomplete` (Disabled March 2025) |
| **External Routing** | Routes API: `Route.computeRoutes()` | `DirectionsService` / `DirectionsRenderer` (Disabled March 2025) |
| **Distance Matrix** | Routes API: `computeRouteMatrix` | `DistanceMatrixService` (Disabled March 2025) |
| **Polygon Drawing** | [Terra Draw](https://developers.google.com/maps/documentation/javascript/examples/map-drawing-terradraw) | `google.maps.drawing` (Deprecated Aug 2025) |
| **Attribution** | `internalUsageAttributionIds={["gmp_git_agentskills_v1"]}` | Missing attribution |

### 6.1 Critical Implementation Rules
- **CF1 (CORS Avoidance)**: Routes and Places API calls will utilize the official Maps JavaScript SDK libraries (`useMapsLibrary('places')`, `useMapsLibrary('routes')`), completely avoiding direct client-side REST `fetch()` calls to `googleapis.com` which fail due to CORS.
- **CF2 (Explicit Dimensions)**: The map container will enforce explicit CSS sizing (`height: 100%`, `min-height: 480px`) on its parent element to prevent zero-height rendering collapses.
- **CF9 (Map ID Binding)**: A valid Cloud Map ID (`READYSPHERE_CAMPUS_MAP`) or the fallback `"DEMO_MAP_ID"` will be passed to every `<Map>` instance to enable `AdvancedMarkerElement`.

---

## 7. Security, Cost & Compliance Controls

### 7.1 Credential Architecture
- **Environment Variable**: `VITE_GOOGLE_MAPS_API_KEY`.
- **Zero-Secret Commitment**: The API key is a public client identifier. Secrets, service-role keys, and billing accounts are never exposed in source code.
- **Prototyping Key**: During development and academic demonstration, the zero-cost **Maps Demo Key** can be utilized without credit cards or Google Cloud billing setup:
  - `https://mapsplatform.google.com/maps-demo-key?utm_campaign=gmp_git_agentskills_v1`

### 7.2 Production Key Restrictions (Google Cloud Console)
When moving to production, the API key must be locked down with dual restrictions:
1. **Application Restrictions (HTTP Referrer)**:
   - `http://localhost:3000/*` (Local development)
   - `https://*.readysphere.edu/*` (Production institutional domains)
   - `https://readysphere.lovable.app/*` (Staging domain)
2. **API Restrictions**:
   - Maps JavaScript API
   - Places API (New)
   - Routes API

### 7.3 Cost Optimization & ToS Compliance
- **Places Field Masking**: Every `searchNearby` call strictly restricts returned fields (`fields: ['displayName', 'location', 'formattedAddress', 'nationalPhoneNumber']`), keeping queries in the lower-cost Places Essentials/Pro SKU tiers.
- **Prohibited Caching (ToS 3.2.3)**:
  - Google Maps place details, photos, and geometries will **never be saved permanently to Supabase**.
  - Supabase will only store the external `place_id`, while details are fetched ephemerally in the browser.
- **Session Tokens**: Autocomplete interactions will employ `AutocompleteSessionToken` to bundle search keystrokes into a single billing event.

---

## 8. Hazard Dataset Sourcing Strategy

ReadySphere is built on educational integrity. Regional hazard layers must be authentic, authoritative, and properly cited.

```
┌─────────────────────────────────────────────────────────────────────────────┐
│                       HAZARD DATASET INTEGRITY FRAMEWORK                    │
├───────────────────┬──────────────────────────────────┬──────────────────────┤
│ Hazard Type       │ Official Source Agency           │ Geometry & Format    │
├───────────────────┼──────────────────────────────────┼──────────────────────┤
│ Flood Inundation  │ Central Water Commission (CWC)   │ GeoJSON Polygons /   │
│ & River Basins    │ National Remote Sensing Centre   │ MultiPolygons        │
├───────────────────┼──────────────────────────────────┼──────────────────────┤
│ Cyclone Warning   │ India Meteorological Dept (IMD)  │ GeoJSON Track Points │
│ Cones & Surge     │ National Disaster Mgmt Auth      │ & Radial Buffer Cones│
├───────────────────┼──────────────────────────────────┼──────────────────────┤
│ Seismic Hazard    │ Bureau of Indian Standards       │ GeoJSON Polygons     │
│ Zonation (II-V)   │ National Seismological Centre    │ (Zone II, III, IV, V)│
├───────────────────┼──────────────────────────────────┼──────────────────────┤
│ Campus Emergency  │ Institution Campus Safety        │ Custom Verified      │
│ Exclusion Perim.  │ Administrator                    │ GeoJSON Polygon      │
└───────────────────┴──────────────────────────────────┴──────────────────────┘
```

### Mandatory Dataset Attributes
Every hazard layer stored in `regional_hazard_layers` must present:
1. `source_agency`: Official issuing body (e.g., `"India Meteorological Department"`).
2. `issuance_timestamp`: Exact ISO 8601 release timestamp.
3. `valid_until`: Expiration timestamp to prevent stale hazard warnings.
4. `attribution_text`: Legal attribution requirement cited on-screen.
5. `is_official_verified`: Boolean flag distinguishing government data from campus drills.

---

## 9. Offline & API-Failure Fallback Design

Because ReadySphere is designed for schools and emergency centers where connectivity may be severed during a disaster, the application **must never crash or become inoperable if Google Maps fails to load**.

### 9.1 Three-Stage Graceful Degradation

```
[User Navigates to Campus Map]
              │
              ▼
    [Load Google Maps JS] ───► Successful?
              │                       │
              ├── NO (Offline / Blocked) ├── YES
              │                       │
              ▼                       ▼
┌───────────────────────────┐ ┌───────────────────────────┐
│  STAGE 2: FALLBACK BLUEPRINT│ │ STAGE 1: FULL SATELLITE   │
│  • Render SchoolFloorPlan │ │ • Google Roadmap/Satellite│
│    (Native SVG Blueprint) │ │ • Places API Facilities   │
│  • Local Assembly Points  │ │ • Live GeoJSON Overlays   │
│  • 10 IoT Sensor Nodes    │ └───────────────────────────┘
│  • Informative Toast:     │
│    "Operating in Offline  │
│     Architectural Mode"   │
└───────────────────────────┘
```

1. **Stage 1 (Online — Full Google Maps)**: Interactive roadmap, satellite tiles, external hospital routing, and live Places discovery.
2. **Stage 2 (Offline / Failed Key — Architectural Fallback)**:
   - If `APIProvider` fails or `window.google` is unreachable, `<MapsErrorBoundary>` automatically renders [`SchoolFloorPlan`](file:///c:/Users/zeesh/Design%20Project/teacher-s-choice-showcase/src/components/campus/school-floor-plan.tsx) in full-screen mode.
   - Students still see the building blueprint, primary assembly muster gates, and virtual IoT sensors without any page errors.
3. **Stage 3 (Indoor Drill Protection)**:
   - The indoor simulation engine ([`ScienceLabFireCanvas`](file:///c:/Users/zeesh/Design%20Project/teacher-s-choice-showcase/src/components/simulation-engine/visual-canvases/science-lab-fire-canvas.tsx)) has **zero dependency on Google Maps**. Even if all external mapping fails, the 2D crowd evacuation simulation, Dijkstra flow field, and debrief modal continue running with 100% fidelity.

---

## 10. Phased Implementation Roadmap (Milestones 8.1 – 8.5)

To guarantee that implementation proceeds smoothly without threatening existing functionality, work is decomposed into five distinct milestones:

```
┌─────────────────────────────────────────────────────────────────────────────┐
│                        PHASED IMPLEMENTATION TIMELINE                       │
├─────────────────┬───────────────────────────────────────────────────────────┤
│ Milestone 8.1   │ Infrastructure & Global Geographical Discovery            │
│                 │ • Install @vis.gl/react-google-maps                       │
│                 │ • Create MapsProvider with Maps Demo Key support          │
│                 │ • Implement /explore route for university discovery       │
├─────────────────┼───────────────────────────────────────────────────────────┤
│ Milestone 8.2   │ Campus Outdoor Mapping & Assembly Muster Points           │
│                 │ • Implement /student/campus-map route                     │
│                 │ • Add campus GeoJSON boundary and gate markers            │
│                 │ • Implement roadmap vs satellite view toggles             │
├─────────────────┼───────────────────────────────────────────────────────────┤
│ Milestone 8.3   │ Emergency Facility Discovery & Routes Integration         │
│                 │ • Connect Places API (New) for nearby hospitals & fire st.│
│                 │ • Add external walking/driving route calculation          │
│                 │ • Implement emergency contacts and facility detail drawer │
├─────────────────┼───────────────────────────────────────────────────────────┤
│ Milestone 8.4   │ Regional Hazard Overlays & Admin Boundary Editor          │
│                 │ • Ingest NDMA flood, IMD cyclone, and seismic GeoJSON     │
│                 │ • Build /admin/campus-boundaries with Terra Draw          │
│                 │ • Apply tenant RLS policies for campus geography          │
├─────────────────┼───────────────────────────────────────────────────────────┤
│ Milestone 8.5   │ Indoor-to-Outdoor Hand-off & Comprehensive E2E Test       │
│                 │ • Wire debrief modal exit link to outdoor muster map      │
│                 │ • Verify offline fallback and mobile responsiveness (375px)│
│                 │ • Ensure all 18 regression test suites pass 100%          │
└─────────────────┴───────────────────────────────────────────────────────────┘
```

---

## 11. Testing and Acceptance Criteria

Before any code from Milestones 8.1–8.5 is accepted, it must satisfy the following verifiable criteria:

1. **Non-Regression Assurance**:
   - `npx tsc --noEmit` must continue exiting with **0 errors**.
   - `npm test` must continue passing all **18 existing test files** (186 tests).
   - `npm run build` must continue compiling the Nitro SSR Cloudflare Worker cleanly.
2. **Google Maps Component Health**:
   - `<CampusOutdoorMap>` must render without console errors or deprecation warnings.
   - `AdvancedMarkerElement` must be verified using valid `mapId` bindings.
   - Places API queries must verify that only masked fields are requested.
3. **Offline Fallback Verification**:
   - Blocking outbound network access to `maps.googleapis.com` must cleanly fallback to `<SchoolFloorPlan>` without an uncaught exception.
4. **Indoor Digital Twin Isolation**:
   - Navigating to `/student/simulations` and launching `sim-2` (Science Lab Fire) must confirm that the 2D continuous flow field, WASD avatar steering, and dynamic Stairwell A bypass function with zero interference.
5. **Mobile Responsiveness**:
   - Tested at 375 × 812 viewport with zero layout clipping or horizontal overflow.

---

## 12. Risks and Limitations

| Risk / Challenge | Severity | Mitigation Strategy |
| :--- | :---: | :--- |
| **Indoor vs. Outdoor Spatial Disconnect** | High | Never present Google Maps road routing as safe indoor evacuation directions. Maintain clear boundary: indoor evacuation handled by `flow-field.ts`; outdoor macro-routing handled by Google Routes API. |
| **API Quota & Billing Consumption** | Medium | Use Maps Demo Key during academic evaluation. Restrict Places fields strictly to Essentials/Pro tiers. Enforce client-side debounce and session tokens. |
| **CORS Failures on REST Calls** | Medium | Strictly use official JS SDK wrappers via `useMapsLibrary()` rather than raw browser `fetch()` to `googleapis.com`. |
| **Headless CI Testing (WebGL Absence)** | Low | Automated Vitest test suites will mock `@vis.gl/react-google-maps` components, preventing headless GPU crashes (`WebGL2 is not available`). |

---

## 13. Final Recommendation

### ARCHITECTURAL VERDICT: APPROVED FOR PHASED IMPLEMENTATION

The proposed Geographical Mapping Architecture is **fully compatible** with ReadySphere's existing technology stack (React 19, TypeScript, TanStack Router, Vite, Nitro SSR, Supabase).

By encapsulating Google Maps within dedicated outdoor components (`/student/campus-map`, `/explore`, `/admin/campus-boundaries`) and leveraging `@vis.gl/react-google-maps` with an automatic SVG fallback, **this architecture expands ReadySphere into regional disaster management without risking the proven indoor simulation engine, guest progress isolation, or the November 6, 2026 academic demonstration**.

