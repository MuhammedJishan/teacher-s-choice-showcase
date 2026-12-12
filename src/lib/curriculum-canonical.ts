/**
 * ReadySphere – Canonical Curriculum & Module Identifier Mapping
 * Milestone 7.4 – Student Progress Repair & Multi-Hazard Standardization
 *
 * Provides a single source of truth for:
 * 1. Module Slugs ("fire", "earthquake", "flood", "cyclone", "general-safety")
 * 2. Database Module Names ("Fire Safety", "Earthquake Preparedness", etc.)
 * 3. Canonical Lesson IDs (1-12, 101-107, 201-207, 301-307, 401-407)
 * 4. Simulation Scenario Associations to Modules
 * 5. Unified Progress Calculation across all Dashboards
 */

import { ALL_CURRICULUM_LESSONS, HazardCategorySlug } from "./curriculum-data";

export interface CanonicalModuleMeta {
  slug: HazardCategorySlug;
  dbModuleName: string;
  displayName: string;
  lessonStartId: number;
  lessonEndId: number;
  totalLessons: number;
  totalSimulations: number;
}

export const CANONICAL_MODULES: Record<HazardCategorySlug, CanonicalModuleMeta> = {
  fire: {
    slug: "fire",
    dbModuleName: "Fire Safety",
    displayName: "Fire Safety & Prevention",
    lessonStartId: 1,
    lessonEndId: 12,
    totalLessons: 12,
    totalSimulations: 4, // sim-1, sim-2, sim-3, sim-4
  },
  earthquake: {
    slug: "earthquake",
    dbModuleName: "Earthquake Preparedness",
    displayName: "Earthquake Preparedness",
    lessonStartId: 101,
    lessonEndId: 107,
    totalLessons: 7,
    totalSimulations: 2, // sim-5, sim-6
  },
  flood: {
    slug: "flood",
    dbModuleName: "Flood Preparedness",
    displayName: "Flood & Inundation Safety",
    lessonStartId: 201,
    lessonEndId: 207,
    totalLessons: 7,
    totalSimulations: 2, // sim-7, sim-8
  },
  cyclone: {
    slug: "cyclone",
    dbModuleName: "Cyclone Preparedness",
    displayName: "Cyclone & High-Wind Shelter",
    lessonStartId: 301,
    lessonEndId: 307,
    totalLessons: 7,
    totalSimulations: 2, // sim-9, sim-10
  },
  "general-safety": {
    slug: "general-safety",
    dbModuleName: "General Emergency & First Aid",
    displayName: "General Emergency & First Aid",
    lessonStartId: 401,
    lessonEndId: 407,
    totalLessons: 7,
    totalSimulations: 2, // sim-11, sim-12
  },
};

/**
 * Mapping of Simulation Scenarios to Canonical Modules
 */
export const SCENARIO_TO_MODULE_MAP: Record<
  string,
  { slug: HazardCategorySlug; dbModuleName: string }
> = {
  "Classroom Evacuation": { slug: "fire", dbModuleName: "Fire Safety" },
  "Science Lab Fire": { slug: "fire", dbModuleName: "Fire Safety" },
  "Blocked Stairwell": { slug: "fire", dbModuleName: "Fire Safety" },
  "Library Smoke Escape": { slug: "fire", dbModuleName: "Fire Safety" },
  "Earthquake Classroom Drill": { slug: "earthquake", dbModuleName: "Earthquake Preparedness" },
  "Campus Seismic Evacuation": { slug: "earthquake", dbModuleName: "Earthquake Preparedness" },
  "Campus Seismic Evacuation Drill": {
    slug: "earthquake",
    dbModuleName: "Earthquake Preparedness",
  },
  "Campus Flood Inundation": { slug: "flood", dbModuleName: "Flood Preparedness" },
  "Campus Flood Inundation Drill": { slug: "flood", dbModuleName: "Flood Preparedness" },
  "Basement Vertical Evacuation": { slug: "flood", dbModuleName: "Flood Preparedness" },
  "Severe Cyclonic Storm Shelter": { slug: "cyclone", dbModuleName: "Cyclone Preparedness" },
  "Severe Cyclonic Storm Shelter Drill": { slug: "cyclone", dbModuleName: "Cyclone Preparedness" },
  "Post-Cyclone Hazard Egress": { slug: "cyclone", dbModuleName: "Cyclone Preparedness" },
  "Science Lab Chemical Smoke Triage": {
    slug: "general-safety",
    dbModuleName: "General Emergency & First Aid",
  },
  "Campus Dispatch Emergency Report Drill": {
    slug: "general-safety",
    dbModuleName: "General Emergency & First Aid",
  },
};

export interface CanonicalLessonItem {
  id: number;
  title: string;
  categorySlug: HazardCategorySlug;
  dbModuleName: string;
  xp: number;
  minutes: number;
}

const LESSON_ID_MAP = new Map<number, CanonicalLessonItem>();
const LESSON_TITLE_MAP = new Map<string, CanonicalLessonItem>();

// Initialize canonical lookup tables
ALL_CURRICULUM_LESSONS.forEach((lesson) => {
  const mod = CANONICAL_MODULES[lesson.categorySlug];
  const item: CanonicalLessonItem = {
    id: lesson.id,
    title: lesson.title,
    categorySlug: lesson.categorySlug,
    dbModuleName: mod ? mod.dbModuleName : lesson.categoryName,
    xp: lesson.xp,
    minutes: lesson.minutes,
  };
  LESSON_ID_MAP.set(lesson.id, item);
  LESSON_TITLE_MAP.set(lesson.title.toLowerCase().trim(), item);
});

/**
 * Resolves a lesson to its canonical record by ID
 */
export function getCanonicalLessonById(id: number): CanonicalLessonItem | undefined {
  return LESSON_ID_MAP.get(id);
}

/**
 * Resolves a lesson to its canonical record by title or alias
 */
export function getCanonicalLessonByTitle(title: string): CanonicalLessonItem | undefined {
  if (!title) return undefined;
  const normalized = title.toLowerCase().trim();

  // 1. Direct match
  const direct = LESSON_TITLE_MAP.get(normalized);
  if (direct) return direct;

  // 2. ID prefix match e.g. "[#101] ..." or "Lesson 101"
  const idMatch = title.match(/(?:\[#|lesson\s+)(\d+)/i);
  if (idMatch && idMatch[1]) {
    const id = parseInt(idMatch[1], 10);
    return LESSON_ID_MAP.get(id);
  }

  // 3. Substring match
  for (const [key, item] of LESSON_TITLE_MAP.entries()) {
    if (key.includes(normalized) || normalized.includes(key)) {
      return item;
    }
  }

  return undefined;
}

/**
 * Resolves module slug from database module_name
 */
export function resolveModuleSlugFromDbName(dbName: string): HazardCategorySlug {
  const norm = dbName.toLowerCase();
  if (norm.includes("fire")) return "fire";
  if (norm.includes("earthquake") || norm.includes("seismic")) return "earthquake";
  if (norm.includes("flood") || norm.includes("inundation")) return "flood";
  if (norm.includes("cyclone") || norm.includes("wind")) return "cyclone";
  return "general-safety";
}

/**
 * Unified calculation of module progress percentage:
 * Combines curriculum lessons (80% weight) and simulation drills (20% weight)
 * into a single consistent formula.
 */
export function calculateModuleProgress(
  completedLessons: number,
  totalLessons: number,
  completedSimulations: number = 0,
  totalSimulations: number = 0,
): number {
  if (totalLessons <= 0) return 0;

  if (totalSimulations <= 0) {
    return Math.min(100, Math.round((completedLessons / totalLessons) * 100));
  }

  // Blended composite: 80% curriculum lessons + 20% practical simulation mastery
  const lessonFactor = (completedLessons / totalLessons) * 80;
  const simFactor = Math.min(1, completedSimulations / totalSimulations) * 20;

  return Math.min(100, Math.round(lessonFactor + simFactor));
}
