// ReadySphere Multi-Hazard Educational Curriculum Data
// Acharya – Central Campus (Soladevanahalli, Bengaluru, Karnataka, India)
// ReadySphere Disaster Preparedness Simulation Engine · Milestone 4

export type HazardCategorySlug = "fire" | "earthquake" | "flood" | "cyclone" | "general-safety";

export interface LessonContentSection {
  heading: string;
  body: string;
  bulletPoints?: string[];
}

export interface CurriculumLesson {
  id: number;
  categorySlug: HazardCategorySlug;
  categoryName: string;
  title: string;
  shortDescription: string;
  minutes: number;
  xp: number;
  keyTakeaways: string[];
  sections: LessonContentSection[];
  safetyCheck: string;
  recommendedNextId?: number;
}

export interface HazardCategoryMeta {
  slug: HazardCategorySlug;
  name: string;
  shortName: string;
  description: string;
  lessonRange: string;
  iconName: string;
  tone: "amber" | "red" | "blue" | "cyan" | "rose";
  standardsRef: string;
}

export const HAZARD_CATEGORIES: HazardCategoryMeta[] = [
  {
    slug: "fire",
    name: "Fire Safety & Prevention",
    shortName: "Fire",
    description:
      "Combustion physics, PASS extinguisher technique, RACE protocol, and lab fire egress.",
    lessonRange: "Lessons 01 – 12",
    iconName: "Flame",
    tone: "amber",
    standardsRef: "NFPA 101 Life Safety Code",
  },
  {
    slug: "earthquake",
    name: "Earthquake Preparedness",
    shortName: "Earthquake",
    description:
      "Seismic wave dynamics, Drop-Cover-Hold On, hazard mitigation, and structural damage inspection.",
    lessonRange: "Lessons 101 – 107",
    iconName: "Activity",
    tone: "red",
    standardsRef: "NDMA & USGS Seismic Guidelines",
  },
  {
    slug: "flood",
    name: "Flood & Inundation Safety",
    shortName: "Flood",
    description:
      "Cloudburst meteorology, three-tier flood warnings, Turn Around Don't Drown, and vertical refuge.",
    lessonRange: "Lessons 201 – 207",
    iconName: "Waves",
    tone: "blue",
    standardsRef: "CWC & NOAA Hydrology Standards",
  },
  {
    slug: "cyclone",
    name: "Cyclone & High-Wind Shelter",
    shortName: "Cyclone",
    description:
      "Tropical depression physics, IMD alert tiers, window shuttering, and deceptive calm in the eye.",
    lessonRange: "Lessons 301 – 307",
    iconName: "Wind",
    tone: "cyan",
    standardsRef: "IMD Cyclone Warning Protocol",
  },
  {
    slug: "general-safety",
    name: "General Emergency & First Aid",
    shortName: "First Aid",
    description:
      "Check-Call-Care doctrine, 5-point emergency dispatch, minor burn care, and spinal trauma rules.",
    lessonRange: "Lessons 401 – 407",
    iconName: "HeartPulse",
    tone: "rose",
    standardsRef: "Red Cross & St John First-Aid Standards",
  },
];

export const ALL_CURRICULUM_LESSONS: CurriculumLesson[] = [
  // =========================================================================
  // CATEGORY 1: FIRE SAFETY (LESSONS 1 - 12)
  // =========================================================================
  {
    id: 1,
    categorySlug: "fire",
    categoryName: "Fire Safety & Prevention",
    title: "Understanding the Fire Triangle",
    shortDescription:
      "The three elements required for combustion: Fuel, Heat, and Oxygen, plus the uninhibited chemical chain reaction.",
    minutes: 8,
    xp: 50,
    keyTakeaways: [
      "Combustion requires Heat, Fuel, and Oxygen in sufficient proportions.",
      "Removing any one element halts the exothermic reaction.",
      "Modern fire science includes the fourth dimension: uninhibited chemical chain reaction (Fire Tetrahedron).",
    ],
    sections: [
      {
        heading: "The Three Essential Elements of Combustion",
        body: "Fire is a high-temperature exothermic chemical reaction between fuel and an oxidant. The traditional Fire Triangle illustrates that fire cannot exist without three components simultaneously present: Oxygen (ambient air contains ~21% O₂; combustion typically requires at least 16%), Fuel (any combustible solid, liquid, or gas), and Heat (activation energy that raises fuel to its autoignition temperature).",
      },
      {
        heading: "Extinguishment Through Element Deprivation",
        body: "All firefighting principles rely on removing one or more sides of the triangle: cooling with water removes heat; smothering with foam or carbon dioxide deprives the fire of oxygen; and shutting off gas lines removes the fuel source.",
        bulletPoints: [
          "Cooling: Lowers fuel temperature below ignition point (e.g., water on wood).",
          "Smothering: Blocks atmospheric oxygen (e.g., fire blanket, CO₂).",
          "Starving: Cuts off the combustible supply (e.g., emergency gas shutoff valve).",
        ],
      },
    ],
    safetyCheck:
      "In school science laboratories, always verify that the master emergency gas shutoff valve is unobstructed.",
    recommendedNextId: 2,
  },
  {
    id: 2,
    categorySlug: "fire",
    categoryName: "Fire Safety & Prevention",
    title: "Common Fire Hazards at School",
    shortDescription:
      "Identify high-risk sources in chemistry labs, overcrowded power strips in computer labs, and blocked exit corridors.",
    minutes: 10,
    xp: 60,
    keyTakeaways: [
      "Electrical daisy-chaining in computer labs causes overheating and insulation breakdown.",
      "Chemical storage in science labs must be segregated by compatibility.",
      "Corridors and exit stairs must maintain 100% unobstructed clearance at all times.",
    ],
    sections: [
      {
        heading: "Electrical Overloads in Academic Facilities",
        body: "The leading cause of institutional fires in colleges is electrical failure. Connecting multi-plug adapters in series ('daisy chaining') draws excessive current through wall outlets, causing resistive heating inside walls without tripping circuit breakers.",
      },
      {
        heading: "Chemical Storage & Flammable Reagents",
        body: "In chemistry laboratories, volatile organic solvents (such as ethanol, acetone, and ether) must be stored in grounded, flame-rated safety cabinets. Never store oxidizers adjacent to organic reducing agents.",
      },
    ],
    safetyCheck:
      "Audit power strips in your computer lab: ensure no strip is plugged into another strip.",
    recommendedNextId: 3,
  },
  {
    id: 3,
    categorySlug: "fire",
    categoryName: "Fire Safety & Prevention",
    title: "Smoke Alarms & Detection",
    shortDescription:
      "Physics of photoelectric and ionization smoke detection (MQ-2 sensor), strobe alarms, and early warning acoustics.",
    minutes: 7,
    xp: 50,
    keyTakeaways: [
      "Ionization detectors respond fastest to flaming fires; photoelectric detectors respond fastest to smoldering fires.",
      "Audible evacuation alarms operate at 85–105 dB to awaken occupants and overcome ambient noise.",
      "Virtual IoT sensor IOT-FIRE-01 demonstrates MQ-2 electrochemical gas and smoke detection.",
    ],
    sections: [
      {
        heading: "Operating Principles of Smoke Sensors",
        body: "Smoke detectors operate primarily via two mechanisms: Photoelectric sensors detect light scattered by large smoke particles entering an optical chamber. Ionization sensors contain a small americium-241 source that ionizes air molecules; entering particulate disrupts current flow, tripping the alarm.",
      },
      {
        heading: "The Crucial First 120 Seconds",
        body: "Modern synthetic classroom furnishings release toxic hydrogen cyanide and carbon monoxide when smoldering. Early alarm detection provides the vital window needed to evacuate before flashover occurs.",
      },
    ],
    safetyCheck:
      "Listen attentively to the school fire alarm sound pattern: standardized NFPA Temporal-3 (three beeps, pause, repeat).",
    recommendedNextId: 4,
  },
  {
    id: 4,
    categorySlug: "fire",
    categoryName: "Fire Safety & Prevention",
    title: "The RACE Response Protocol",
    shortDescription:
      "Rescue, Alarm, Contain, Evacuate/Extinguish — the standardized institutional emergency fire sequence.",
    minutes: 12,
    xp: 80,
    keyTakeaways: [
      "R: Rescue anyone in immediate physical danger without placing yourself at unreasonable risk.",
      "A: Alarm — pull the nearest manual call point and call campus emergency dispatch.",
      "C: Contain — close doors behind you to compartmentalize smoke and fire.",
      "E: Evacuate or Extinguish — evacuate via designated stairwells; only fight small incipient fires.",
    ],
    sections: [
      {
        heading: "Institutional Emergency Doctrine",
        body: "The RACE acronym is universally mandated in schools, universities, and hospitals. It creates an unambiguous sequence of prioritized actions that prevent panic and ensure occupant safety before property salvage.",
      },
      {
        heading: "The Power of Closing Doors (Containment)",
        body: "A standard solid-core classroom door can hold back heat, toxic gases, and flames for 20 to 45 minutes. Simply closing doors during evacuation starves the fire of fresh air and protects escape stairwells.",
      },
    ],
    safetyCheck:
      "When exiting any room during a fire drill, always close the door behind you firmly without locking it.",
    recommendedNextId: 5,
  },
  {
    id: 5,
    categorySlug: "fire",
    categoryName: "Fire Safety & Prevention",
    title: "Fire Extinguishers: The PASS Technique",
    shortDescription:
      "Pull the pin, Aim low at the base, Squeeze the lever, Sweep side to side; Extinguisher classes A, B, C, D, K.",
    minutes: 11,
    xp: 80,
    keyTakeaways: [
      "P: Pull the tamper seal pin.",
      "A: Aim nozzle low at the base of the flames, not at the rising smoke.",
      "S: Squeeze the discharge handle firmly.",
      "S: Sweep nozzle smoothly from side to side across the burning surface.",
      "Classes: A (Wood/Paper), B (Flammable Liquids), C (Energized Electrical), D (Combustible Metals), K (Cooking Oils).",
    ],
    sections: [
      {
        heading: "The PASS Method",
        body: "Portable fire extinguishers contain approximately 10 to 25 seconds of chemical agent. To maximize effectiveness, stand 6 to 8 feet away, keep your back to an unhindered exit, and execute the four PASS steps.",
      },
      {
        heading: "Matching Extinguisher Agent to Fire Class",
        body: "Using water on an electrical fire (Class C) risks fatal shock. Using water on a grease or solvent fire (Class B/K) causes violent steam explosion and fire spread. ABC dry chemical (monoammonium phosphate) is standard across campus corridors.",
      },
    ],
    safetyCheck:
      "Check the pressure gauge on the nearest corridor extinguisher: ensure the needle rests in the green zone.",
    recommendedNextId: 6,
  },
  {
    id: 6,
    categorySlug: "fire",
    categoryName: "Fire Safety & Prevention",
    title: "Reading Evacuation Maps",
    shortDescription:
      "Interpreting campus blueprint CAD layouts, identifying primary vs secondary egress paths, and locating manual call points.",
    minutes: 9,
    xp: 70,
    keyTakeaways: [
      "Every room has a posted schematic showing 'You Are Here' and two distinct egress paths.",
      "Primary route leads to the closest rated stairwell; secondary route avoids potential corridor blockages.",
      "Emergency lighting and illuminated green EXIT signs remain powered during main grid outages.",
    ],
    sections: [
      {
        heading: "Anatomy of an Institutional Egress Plan",
        body: "Campus blueprints follow architectural graphic standards: thick solid lines represent fire-rated barrier walls; directional arrows show egress trajectories; icons indicate fire alarm pull stations, extinguishers, and external muster zones.",
      },
    ],
    safetyCheck:
      "Locate the emergency evacuation plaque mounted adjacent to your classroom entrance door.",
    recommendedNextId: 7,
  },
  {
    id: 7,
    categorySlug: "fire",
    categoryName: "Fire Safety & Prevention",
    title: "Stop, Drop and Roll",
    shortDescription:
      "Immediate physical technique if clothing catches fire: protect face, drop to ground, roll back and forth to smother flames.",
    minutes: 6,
    xp: 50,
    keyTakeaways: [
      "Running fans the flames with oxygen, causing rapid thermal escalation.",
      "Cover your face with hands to protect the airway and eyes from scorching heat.",
      "Roll side to side on the floor until the flames are fully smothered.",
    ],
    sections: [
      {
        heading: "Physics of Smothering On-Body Flames",
        body: "When clothing catches fire, panic instincts cause victims to run. Running increases airflow, dramatically intensifying the combustion rate. Dropping horizontally and rolling compresses the fabric against the ground, starving the flame of oxygen.",
      },
    ],
    safetyCheck:
      "If a classmate's clothing ignites, instruct them loudly to drop immediately; wrap them in a heavy wool fire blanket if available.",
    recommendedNextId: 8,
  },
  {
    id: 8,
    categorySlug: "fire",
    categoryName: "Fire Safety & Prevention",
    title: "Escaping Through Smoke",
    shortDescription:
      "Why thermal buoyancy forces toxic combustion gases to the ceiling, and why crawling low in the bottom 30cm preserves oxygen.",
    minutes: 10,
    xp: 80,
    keyTakeaways: [
      "Smoke rises because hot gases have lower density than cool ambient air.",
      "The cleanest, coolest air with highest oxygen concentration settles in the lowest 30–50 cm.",
      "Thermal gas inhalation scorches lung tissue; crawling low prevents acute airway edema.",
    ],
    sections: [
      {
        heading: "Thermal Stratification in Corridors",
        body: "In an active structure fire, temperatures at ceiling level can exceed 600°C while floor level remains under 45°C. Superheated smoke contains carbon monoxide, hydrogen cyanide, and toxic particulates that cause rapid unconsciousness.",
      },
    ],
    safetyCheck:
      "In smoke drills, drop on your hands and knees and keep your head in the clean breathable air zone.",
    recommendedNextId: 9,
  },
  {
    id: 9,
    categorySlug: "fire",
    categoryName: "Fire Safety & Prevention",
    title: "Assembly Points & Headcounts",
    shortDescription:
      "Designated outdoor muster zones, muster marshal roll calls, communicating unaccounted occupants to fire officials.",
    minutes: 8,
    xp: 60,
    keyTakeaways: [
      "Never re-enter a burning building to retrieve belongings or pets.",
      "Assemble at designated muster zones at least 1.5 times the building height away from walls.",
      "Teachers and student safety marshals perform systematic roll calls to identify missing persons.",
    ],
    sections: [
      {
        heading: "Muster Zone Protocol",
        body: "The evacuation is not complete until every occupant is physically accounted for. Re-entering a building accounts for over 30% of civilian fire fatalities. Clear communication between marshals and municipal responders saves lives.",
      },
    ],
    safetyCheck:
      "Know your cohort's designated assembly point on the Central Campus athletic grounds.",
    recommendedNextId: 10,
  },
  {
    id: 10,
    categorySlug: "fire",
    categoryName: "Fire Safety & Prevention",
    title: "Helping Classmates with Disabilities",
    shortDescription:
      "Areas of Refuge, designated stairwell evacuation chairs, buddy system protocols, and sensory alarm accommodations.",
    minutes: 12,
    xp: 90,
    keyTakeaways: [
      "Students with mobility, visual, or hearing impairments require pre-assigned safety buddies.",
      "Areas of Refuge provide 1–2 hour fire-rated sheltering inside stairwell landings with two-way intercoms.",
      "Never attempt to carry a motorized wheelchair down stairs; use specialized evacuation transit chairs.",
    ],
    sections: [
      {
        heading: "Inclusive Emergency Egress Plans",
        body: "Universal design in disaster preparedness ensures that students with permanent or temporary mobility restrictions are never left behind. Designated Areas of Refuge are pressurized to keep smoke out while awaiting trained rescue teams.",
      },
    ],
    safetyCheck:
      "Check if your academic block stairwells feature designated Areas of Refuge with two-way communication call boxes.",
    recommendedNextId: 11,
  },
  {
    id: 11,
    categorySlug: "fire",
    categoryName: "Fire Safety & Prevention",
    title: "Lab & Kitchen Fire Safety",
    shortDescription:
      "Gas master emergency shutoffs, chemical fume hood safety, Class K wet-chemical agents, and grease fire handling.",
    minutes: 10,
    xp: 70,
    keyTakeaways: [
      "Never throw water on cooking oil or grease fires; use Class K wet chemical or cover with a metal lid.",
      "Fume hoods contain volatile chemical vapors; close sash fully when unattended.",
      "Science labs require specialized emergency gas solenoid shutoff buttons near exit doors.",
    ],
    sections: [
      {
        heading: "Chemistry Lab & Dining Hall Hazards",
        body: "High-temperature cooking oils in campus dining halls autoignite at ~350°C. Water poured onto boiling oil vaporizes explosively (1 liter of water expands to 1,700 liters of steam), generating a catastrophic fireball.",
      },
    ],
    safetyCheck:
      "In the chemistry lab, identify the large red emergency gas cut-off push button located beside the exit door.",
    recommendedNextId: 12,
  },
  {
    id: 12,
    categorySlug: "fire",
    categoryName: "Fire Safety & Prevention",
    title: "Final Fire Safety Assessment",
    shortDescription:
      "Comprehensive synthesis of NFPA life safety standards, fire science, egress routing, and emergency action plans.",
    minutes: 20,
    xp: 150,
    keyTakeaways: [
      "Synthesizes the Fire Triangle, RACE, PASS, smoke movement, and inclusive egress protocols.",
      "Tests student situational decision-making under simulated campus emergency scenarios.",
      "Earning 80%+ awards the Fire Safety Graduate certification and 150 XP.",
    ],
    sections: [
      {
        heading: "Comprehensive Curriculum Synthesis",
        body: "This comprehensive evaluation tests your ability to make rapid, scientifically grounded life-safety decisions during institutional fire scenarios. Review all core principles before taking the certification quiz.",
      },
    ],
    safetyCheck:
      "Verify all lessons 1–11 are marked complete to unlock full Fire Safety Graduate honors.",
    recommendedNextId: 101,
  },

  // =========================================================================
  // CATEGORY 2: EARTHQUAKE PREPAREDNESS (LESSONS 101 - 107)
  // =========================================================================
  {
    id: 101,
    categorySlug: "earthquake",
    categoryName: "Earthquake Preparedness",
    title: "Seismic Waves & Ground Acceleration (P & S Waves)",
    shortDescription:
      "Compressional Primary (P) waves, shear Secondary (S) waves, and Peak Ground Acceleration (PGA) measured in Gal.",
    minutes: 8,
    xp: 50,
    keyTakeaways: [
      "P-waves travel fastest (~6 km/s) and cause vertical compression; S-waves follow and cause destructive transverse shaking.",
      "Peak Ground Acceleration (PGA) is measured in Gal (1 Gal = 1 cm/s²).",
      "Virtual sensor IOT-SEIS-03 simulates 3-axis ADXL345 ground acceleration.",
    ],
    sections: [
      {
        heading: "Seismic Wave Propagation",
        body: "Earthquakes release elastic strain energy stored in tectonic faults. Primary (P) waves arrive first as a sharp thump or rattle. Secondary (S) waves and Rayleigh/Love surface waves follow seconds later, generating severe side-to-side shear forces that damage buildings.",
      },
    ],
    safetyCheck:
      "When you feel the initial P-wave jolt, react immediately: do not wait for heavy shaking to begin.",
    recommendedNextId: 102,
  },
  {
    id: 102,
    categorySlug: "earthquake",
    categoryName: "Earthquake Preparedness",
    title: "The Golden Rule: Drop, Cover and Hold On",
    shortDescription:
      "Hands and knees posture, taking cover under sturdy furniture, shielding head and neck, and holding on until shaking stops.",
    minutes: 10,
    xp: 60,
    keyTakeaways: [
      "DROP down onto hands and knees before ground acceleration knocks you down.",
      "COVER your head and neck under a sturdy student desk or table.",
      "HOLD ON to the desk leg with one hand; protect your neck with the other until shaking completely ceases.",
    ],
    sections: [
      {
        heading: "Biomechanics of the Four-Step Posture",
        body: "Studies by earthquake engineers show that over 80% of seismic injuries result from falling ceiling tiles, light fixtures, and unanchored furniture, not structural collapse. The Drop, Cover & Hold On posture protects vital cranial and cervical structures.",
      },
    ],
    safetyCheck:
      "Ensure knee clearance spaces beneath your study desks are not blocked by backpacks or boxes.",
    recommendedNextId: 103,
  },
  {
    id: 103,
    categorySlug: "earthquake",
    categoryName: "Earthquake Preparedness",
    title: "Classroom & Lab Hazard Mitigation",
    shortDescription:
      "L-bracket wall anchors for tall shelving, secondary ceiling cables for projectors, and latching hazardous reagent cabinets.",
    minutes: 9,
    xp: 70,
    keyTakeaways: [
      "Tall bookcases and chemical storage must be anchored to load-bearing wall studs.",
      "Ceiling projectors require secondary steel safety tether cables.",
      "Window glazing should have shatter-resistant safety laminate film.",
    ],
    sections: [
      {
        heading: "Non-Structural Seismic Hazard Reduction",
        body: "Non-structural components represent up to 70% of a school building's total value and the primary source of seismic casualties. Simple retrofits—such as positive mechanical door latches on cabinets—prevent toxic spills during tremors.",
      },
    ],
    safetyCheck:
      "Inspect tall storage cabinets in your laboratory: verify metal L-brackets connect the cabinet top to structural walls.",
    recommendedNextId: 104,
  },
  {
    id: 104,
    categorySlug: "earthquake",
    categoryName: "Earthquake Preparedness",
    title: "Why You Must NOT Run or Use Elevators",
    shortDescription:
      "Falling debris hazards at exterior doorways, elevator power failure, cable shearing, and panic crush mechanics.",
    minutes: 7,
    xp: 50,
    keyTakeaways: [
      "Running outside during shaking exposes occupants to falling parapets, glass, and exterior masonry.",
      "Elevators can lose power instantly, stranding occupants between floors with counterweight shearing risks.",
      "Remain inside under cover until all ground motion terminates.",
    ],
    sections: [
      {
        heading: "The Danger Zone Around Building Perimeters",
        body: "Exterior building facades are the most lethal hazard zone during seismic shaking. Parapet bricks, window glass, and heavy architectural cornices break loose and fall directly onto sidewalks. Running outside during active tremor dramatically increases fatality risk.",
      },
    ],
    safetyCheck:
      "Never rush for exits or elevators while shaking continues; stay sheltered under sturdy furniture.",
    recommendedNextId: 105,
  },
  {
    id: 105,
    categorySlug: "earthquake",
    categoryName: "Earthquake Preparedness",
    title: "Structural Damage Assessment: Cracks vs Tilt",
    shortDescription:
      "Differentiating cosmetic plaster hairline fissures from diagonal 45° X-shear structural cracks and foundation tilt.",
    minutes: 11,
    xp: 80,
    keyTakeaways: [
      "Hairline superficial cracks (<1mm) in paint or drywall do not indicate structural failure.",
      "Diagonal 45-degree X-cracks across reinforced concrete pillars indicate severe shear failure.",
      "Virtual sensor IOT-TILT-04 monitors structural deflection (tilt > 1.5° triggers evacuation).",
    ],
    sections: [
      {
        heading: "Post-Quake Visual Inspection Guidelines",
        body: "Only certified structural engineers can declare a building safe for re-entry. However, students and staff must recognise red-flag hazards: deep diagonal fractures in load-bearing columns, spalled concrete exposing rebar, and jammed doors caused by frame racking.",
      },
    ],
    safetyCheck:
      "If any structural column exhibits exposed steel rebar or 45° shear cracks, do not enter; cordon off the area.",
    recommendedNextId: 106,
  },
  {
    id: 106,
    categorySlug: "earthquake",
    categoryName: "Earthquake Preparedness",
    title: "Safe Post-Quake Egress & Open Ground Assembly",
    shortDescription:
      "Orderly room egress after shaking terminates, maintaining overhead awareness, avoiding masonry facades, and assembling on open fields.",
    minutes: 10,
    xp: 80,
    keyTakeaways: [
      "Evacuate only AFTER ground shaking stops; be prepared for strong aftershocks.",
      "Shield your head with a book, bag, or hands while exiting stairwells.",
      "Assemble on open sports fields far away from electrical power lines, light poles, and tall buildings.",
    ],
    sections: [
      {
        heading: "Systematic Egress Procedure",
        body: "Once shaking has ceased, occupants should systematically evacuate using stairwells (never elevators). Watch for shattered glass and cracked stair treads. Proceed to designated open grounds where secondary collapse hazards cannot reach.",
      },
    ],
    safetyCheck:
      "Follow safety marshals along designated open paths directly to the Central Campus athletic grounds.",
    recommendedNextId: 107,
  },
  {
    id: 107,
    categorySlug: "earthquake",
    categoryName: "Earthquake Preparedness",
    title: "Final Earthquake Safety Assessment",
    shortDescription:
      "Comprehensive evaluation of seismic protective postures, structural damage signs, and post-tremor campus evacuation.",
    minutes: 15,
    xp: 120,
    keyTakeaways: [
      "Synthesizes P & S wave physics, Drop-Cover-Hold On execution, and post-quake evacuation.",
      "Reinforces why buildings must undergo professional engineering inspection before reoccupation.",
      "Awards 120 XP upon passing with 80%+ score.",
    ],
    sections: [
      {
        heading: "Earthquake Readiness Certification",
        body: "Demonstrate your understanding of seismic risk mitigation, real-time protective instincts, and calm post-earthquake evacuation leadership.",
      },
    ],
    safetyCheck:
      "Take the Earthquake Certification Assessment to verify your mastery of seismic survival.",
    recommendedNextId: 201,
  },

  // =========================================================================
  // CATEGORY 3: FLOOD PREPAREDNESS (LESSONS 201 - 207)
  // =========================================================================
  {
    id: 201,
    categorySlug: "flood",
    categoryName: "Flood & Inundation Safety",
    title: "Understanding Inundation & Cloudburst Meteorology",
    shortDescription:
      "Short-duration localized convective downpours (>100mm/hr), urban impervious surface runoff, and watershed drainage.",
    minutes: 8,
    xp: 50,
    keyTakeaways: [
      "Cloudbursts deposit intense precipitation (>100 mm/hr) over localized areas, overwhelming campus stormwater drains.",
      "Paved parking lots and walkways prevent soil infiltration, producing rapid flash surface runoff.",
      "Virtual sensor IOT-RAIN-06 monitors tipping-bucket precipitation rates.",
    ],
    sections: [
      {
        heading: "Urban Hydrology & Inundation Mechanics",
        body: "Unlike slow riverine flooding, flash flooding and cloudburst inundation occur within minutes. High ratios of impermeable concrete across university campuses accelerate runoff velocities toward basement laboratories and low-lying culverts.",
      },
    ],
    safetyCheck:
      "Identify the lowest ground elevations on campus (such as the south culvert and engineering basement).",
    recommendedNextId: 202,
  },
  {
    id: 202,
    categorySlug: "flood",
    categoryName: "Flood & Inundation Safety",
    title: "Three-Tier Flood Alert Levels: Advisory, Warning, Inundation",
    shortDescription:
      "Advisory (low-lying pooling), Warning (rapid stormwater surge), and Severe Inundation (critical facility flooding).",
    minutes: 9,
    xp: 60,
    keyTakeaways: [
      "Advisory: Water level 20–50 cm; minor outdoor pooling; avoid low pedestrian culverts.",
      "Warning: Water level 50–100 cm; rapid surge; basement access prohibited.",
      "Severe Inundation: Water level >100 cm; vertical evacuation to Floor 2+ mandatory.",
    ],
    sections: [
      {
        heading: "Institutional Flood Warning System",
        body: "ReadySphere maps flood risks to a three-tier alert architecture corresponding to Central Water Commission standards. Early advisory alerts allow facilities to deploy flood barriers and secure ground-level electrical switchgear.",
      },
    ],
    safetyCheck:
      "Monitor the Unified IoT Hub for IOT-FLOD-05 water depth updates during heavy monsoon downpours.",
    recommendedNextId: 203,
  },
  {
    id: 203,
    categorySlug: "flood",
    categoryName: "Flood & Inundation Safety",
    title: "'Turn Around, Don't Drown': Force of Moving Water",
    shortDescription:
      "Hydrodynamic buoyancy and drag: why 15cm of rushing water knocks adults down and 30cm floats passenger cars.",
    minutes: 10,
    xp: 70,
    keyTakeaways: [
      "Just 15 cm (6 inches) of rapidly moving floodwater can sweep a healthy adult off their feet.",
      "30 cm (12 inches) of moving water exerts enough lateral force and buoyancy to float most vehicles.",
      "Never wade through moving floodwater or drive through flooded campus perimeter roads.",
    ],
    sections: [
      {
        heading: "The Hydrodynamic Power of Floodwater",
        body: "Water weighs approximately 1,000 kg per cubic meter (62.4 lbs/ft³). When moving at 10 km/h, floodwater exerts immense dynamic pressure against legs and car tires. Buoyancy counteracts vehicle weight, eliminating tire friction.",
      },
    ],
    safetyCheck:
      "If water covers a walkway or road, turn around; never test the depth with your body or vehicle.",
    recommendedNextId: 204,
  },
  {
    id: 204,
    categorySlug: "flood",
    categoryName: "Flood & Inundation Safety",
    title: "Campus Drainage, Culverts & Retention Basins",
    shortDescription:
      "Storm sewer grates, detention ponds, silt traps, and ultrasonic HC-SR04 depth telemetry monitoring.",
    minutes: 8,
    xp: 60,
    keyTakeaways: [
      "Storm drains generate powerful intake suction vortices that can trap individuals underwater.",
      "Campus retention ponds regulate discharge rates into municipal waterways.",
      "Ultrasonic distance sensors (IOT-FLOD-05) measure water depth in real time.",
    ],
    sections: [
      {
        heading: "Stormwater Infrastructure Safety",
        body: "Drainage culverts and catch basins are hazardous during heavy rain. High differential pressure across blocked grates creates lethal entrapment suction. Keep at least 5 meters distance from open culvert mouths.",
      },
    ],
    safetyCheck:
      "Never play, wade, or attempt to clear debris near submerged storm culvert grates.",
    recommendedNextId: 205,
  },
  {
    id: 205,
    categorySlug: "flood",
    categoryName: "Flood & Inundation Safety",
    title: "Electrical & Submerged Infrastructure Hazards",
    shortDescription:
      "Submerged transformer vaults, ground fault electrocution in floodwater, floating debris, and biological contaminants.",
    minutes: 9,
    xp: 70,
    keyTakeaways: [
      "Water conducting current from submerged power panels can electrocute occupants from meters away.",
      "Floodwaters carry dangerous sewage, industrial chemicals, and sharp submerged debris.",
      "All electrical distribution panels must be elevated at least 1.5 meters above maximum ground flood lines.",
    ],
    sections: [
      {
        heading: "Invisible Hazards in Standing Floodwater",
        body: "Floodwater is not clean rainwater; it carries pathogens, hazardous chemicals from science lab drains, and hidden trip hazards. If energized electrical equipment is submerged, electric currents radiate through the water, creating lethal shock zones.",
      },
    ],
    safetyCheck:
      "Never step into standing water that touches electrical outlets, cords, or basement switchboards.",
    recommendedNextId: 206,
  },
  {
    id: 206,
    categorySlug: "flood",
    categoryName: "Flood & Inundation Safety",
    title: "Vertical Evacuation vs High-Ground Routes",
    shortDescription:
      "When to seek elevated vertical refuge on upper building floors (Floor 2+) rather than attempting dangerous overland transit.",
    minutes: 10,
    xp: 80,
    keyTakeaways: [
      "If campus roadways are submerged, attempting outdoor overland evacuation is more dangerous than sheltering high.",
      "Move to Floor 2 or Floor 3 in reinforced concrete multi-story academic buildings.",
      "Carry emergency potable water, communication devices, and first-aid kits to vertical refuge areas.",
    ],
    sections: [
      {
        heading: "Strategic Vertical Refuge",
        body: "During severe flash flooding, moving upward inside a sound, reinforced multi-story concrete building ('vertical evacuation') provides immediate safety. Do not attempt to wade across campus grounds to reach personal vehicles.",
      },
    ],
    safetyCheck:
      "Know the designated vertical refuge zones (Floor 2+) in your academic department.",
    recommendedNextId: 207,
  },
  {
    id: 207,
    categorySlug: "flood",
    categoryName: "Flood & Inundation Safety",
    title: "Final Flood Preparedness Assessment",
    shortDescription:
      "Mastery of flood alerts, rapid inundation avoidance, vertical evacuation tactics, and post-flood sanitation.",
    minutes: 15,
    xp: 120,
    keyTakeaways: [
      "Evaluates three-tier alert response, hydrodynamic safety, and electrical hazard awareness.",
      "Tests student decision-making during simulated flash flooding and culvert failure.",
      "Awards Flood Preparedness badge upon passing with 80%+ score.",
    ],
    sections: [
      {
        heading: "Flood Preparedness Certification",
        body: "Complete this assessment to certify your knowledge of flood risk management, vertical sheltering protocols, and monsoon hazard navigation.",
      },
    ],
    safetyCheck: "Take the Flood Certification Assessment in the Flood Simulation Centre.",
    recommendedNextId: 301,
  },

  // =========================================================================
  // CATEGORY 4: CYCLONE PREPAREDNESS (LESSONS 301 - 307)
  // =========================================================================
  {
    id: 301,
    categorySlug: "cyclone",
    categoryName: "Cyclone & High-Wind Shelter",
    title: "Tropical Cyclone Physics: Low Pressure & Wind Velocity",
    shortDescription:
      "Coriolis deflection, warm sea surface evaporation, barometric pressure collapse, and aerodynamic drag on structures.",
    minutes: 8,
    xp: 50,
    keyTakeaways: [
      "Tropical cyclones derive energy from warm ocean water (>26.5°C) and spiral around intense low-pressure cores.",
      "Wind force increases with the square of wind velocity: doubling wind speed quadruples destructive force.",
      "Virtual sensors IOT-WIND-07 (anemometer) and IOT-BARO-08 (barometer) monitor atmospheric dynamics.",
    ],
    sections: [
      {
        heading: "Atmospheric Thermodynamics of Cyclones",
        body: "Tropical cyclones are massive atmospheric heat engines. Sinking atmospheric pressure in the core draws in surrounding winds. Under Bernoulli's principle, rapid pressure drops below 950 hPa correspond to destructive sustained gales exceeding 150 km/h.",
      },
    ],
    safetyCheck:
      "Observe barometric pressure trends: rapid drops in pressure indicate an approaching cyclonic core.",
    recommendedNextId: 302,
  },
  {
    id: 302,
    categorySlug: "cyclone",
    categoryName: "Cyclone & High-Wind Shelter",
    title: "IMD Cyclone Alert Tiers: Watch, Warning, Landfall",
    shortDescription:
      "Yellow (Watch 48h), Orange (Warning 24h), and Red (Landfall 12h) alert bulletins and community readiness triggers.",
    minutes: 9,
    xp: 60,
    keyTakeaways: [
      "Yellow Cyclone Watch: Issued 48 hours before storm onset; verify campus emergency kits and generators.",
      "Orange Cyclone Warning: Issued 24 hours prior; cancel outdoor events, close storm shutters, prepare shelters.",
      "Red Landfall Alert: Issued 12 hours prior; mandatory shelter-in-place in reinforced interior spaces.",
    ],
    sections: [
      {
        heading: "The India Meteorological Department 4-Stage Warning System",
        body: "The IMD uses a color-coded alert matrix to communicate storm severity. Understanding these alert tiers allows academic administrators and safety marshals to initiate orderly protective steps well before destructive gales reach campus.",
      },
    ],
    safetyCheck:
      "When an IMD Orange Warning is declared, halt all outdoor sports and return to reinforced campus buildings.",
    recommendedNextId: 303,
  },
  {
    id: 303,
    categorySlug: "cyclone",
    categoryName: "Cyclone & High-Wind Shelter",
    title: "Campus Window Shuttering & Flying Debris Protection",
    shortDescription:
      "Securing outdoor furniture, impact-resistant shuttering, and avoiding exterior glass facades under extreme gales.",
    minutes: 8,
    xp: 60,
    keyTakeaways: [
      "Over 75% of cyclone structural failures begin when an exterior window or door breaches.",
      "Loose corrugated tin roofing sheets, tree branches, and trash bins become lethal high-speed missiles.",
      "Close all exterior storm shutters and assemble in reinforced interior corridors away from glass.",
    ],
    sections: [
      {
        heading: "Aerodynamic Envelope Integrity",
        body: "If high winds breach a large exterior classroom window, hurricane-force air rushes inside. This creates massive internal pressurization while the roof experiences external suction (Bernoulli effect), often blowing the entire roof structure off the building.",
      },
    ],
    safetyCheck:
      "Ensure classroom windows are latched and stay away from glass facades during gale conditions.",
    recommendedNextId: 304,
  },
  {
    id: 304,
    categorySlug: "cyclone",
    categoryName: "Cyclone & High-Wind Shelter",
    title: "The Deceptive 'Eye of the Storm' & Wind Direction Shift",
    shortDescription:
      "Why central barometric calm is temporary, and how the rear eyewall strikes with sudden opposite-direction gales.",
    minutes: 10,
    xp: 70,
    keyTakeaways: [
      "The eye of a tropical cyclone is a circular zone of sinking air, clear skies, and calm winds (typically 20–50 km across).",
      "Do NOT leave shelter during the eye: the storm is not over.",
      "The rear eyewall strikes abruptly with equal or greater intensity from the opposite direction.",
    ],
    sections: [
      {
        heading: "The Eye of the Cyclone Trap",
        body: "Many cyclone casualties occur when occupants mistakenly assume the storm has passed when the calm eye arrives. Wandering outside exposes individuals to sudden violent gales when the opposite wall of the eyewall strikes minutes later.",
      },
    ],
    safetyCheck:
      "Remain inside designated interior shelter rooms until official IMD 'All Clear' bulletins are broadcast.",
    recommendedNextId: 305,
  },
  {
    id: 305,
    categorySlug: "cyclone",
    categoryName: "Cyclone & High-Wind Shelter",
    title: "Emergency Kit Assembly for Extended Power Loss",
    shortDescription:
      "High-output LED torches, NOAA/IMD battery radios, potable water supplies, and secure institutional communication.",
    minutes: 7,
    xp: 50,
    keyTakeaways: [
      "Cyclones frequently sever electrical grids and municipal water pumps for 3 to 7 days.",
      "Prepare battery-powered radios, power banks, first-aid kits, non-perishable food, and 3 liters of water per person per day.",
      "Store digital copies of critical identification and academic records in waterproof containers.",
    ],
    sections: [
      {
        heading: "Post-Disaster Self-Sufficiency",
        body: "Severe cyclones knock down transmission towers, leaving institutions without municipal power or tap water. Campus disaster plans must maintain 72-hour autonomous emergency supplies for all residential students and staff.",
      },
    ],
    safetyCheck:
      "Verify that battery-operated emergency megaphones and high-output LED torches are fully charged.",
    recommendedNextId: 306,
  },
  {
    id: 306,
    categorySlug: "cyclone",
    categoryName: "Cyclone & High-Wind Shelter",
    title: "Post-Storm Electrical Safety & Downed Power Lines",
    shortDescription:
      "Treating all fallen cables as energized, maintaining 10-meter clearance, and avoiding water-logged metal fences.",
    minutes: 9,
    xp: 70,
    keyTakeaways: [
      "Always assume any downed wire is live and deadly; keep at least a 10-meter (33-foot) perimeter.",
      "Fallen cables can energize chain-link metal fences, puddles, and tree branches.",
      "Do not step out of vehicles touching downed wires unless the vehicle is on fire.",
    ],
    sections: [
      {
        heading: "High-Voltage Hazards Following Cyclonic Gales",
        body: "The danger does not end when the wind stops. High-voltage 11kV and 415V distribution wires frequently snap and lie hidden under fallen leaves or in standing puddles. Stepping near them can cause step-potential electrocution.",
      },
    ],
    safetyCheck:
      "Maintain a strict 10-meter exclusion zone around any fallen utility wire; alert campus security immediately.",
    recommendedNextId: 307,
  },
  {
    id: 307,
    categorySlug: "cyclone",
    categoryName: "Cyclone & High-Wind Shelter",
    title: "Final Cyclone Preparedness Assessment",
    shortDescription:
      "Synthesis of tropical cyclonic weather dynamics, shelter-in-place execution, and post-storm hazard mitigation.",
    minutes: 15,
    xp: 120,
    keyTakeaways: [
      "Evaluates tropical cyclone physics, IMD alert interpretations, and indoor sheltering protocols.",
      "Tests student decisions during high-velocity gales and the eye-of-the-storm calm trap.",
      "Awards Cyclone Readiness badge upon passing with 80%+ score.",
    ],
    sections: [
      {
        heading: "Cyclone Safety Certification",
        body: "Complete the certification assessment in the Cyclone Simulation Centre to demonstrate complete mastery of tropical cyclone survival strategies.",
      },
    ],
    safetyCheck: "Complete the Cyclone Certification Assessment in the Cyclone Simulation Centre.",
    recommendedNextId: 401,
  },

  // =========================================================================
  // CATEGORY 5: GENERAL EMERGENCY & FIRST AID (LESSONS 401 - 407)
  // =========================================================================
  {
    id: 401,
    categorySlug: "general-safety",
    categoryName: "General Emergency & First Aid",
    title: "The 'Check, Call, Care' Protocol & Scene Safety",
    shortDescription:
      "Assessing immediate environmental threats before approaching casualties to prevent rescuer incapacitation.",
    minutes: 8,
    xp: 50,
    keyTakeaways: [
      "CHECK the scene for danger (live wires, toxic gas, fire) before approaching.",
      "CALL for campus medical help or dial 112 / 108 immediately.",
      "CARE for the victim within the scope of your certified training.",
      "Never become a second victim: a fallen rescuer depletes response capacity.",
    ],
    sections: [
      {
        heading: "The First Rule of Rescue: Rescuer Safety",
        body: "The universal first-aid sequence begins with scene evaluation. Rushing into an electrical closet or fume-filled corridor to assist a collapsed classmate frequently results in two casualties instead of one.",
      },
    ],
    safetyCheck:
      "Always pause 5 seconds at the edge of any incident scene to scan for fire, gas, and live electrical hazards.",
    recommendedNextId: 402,
  },
  {
    id: 402,
    categorySlug: "general-safety",
    categoryName: "General Emergency & First Aid",
    title: "Accurate Dispatch Reporting: The 5-Point Message",
    shortDescription:
      "Communicating What, Where, Who, Hazards, and Requested Services clearly to emergency dispatchers (112/108).",
    minutes: 9,
    xp: 60,
    keyTakeaways: [
      "State EXACT physical location first (Campus, Building Block, Floor, Room).",
      "Explain the incident type (What Happened).",
      "Specify number of casualties and their consciousness/breathing state.",
      "Report active hazards (smoke, chemical spills, energized lines).",
      "Request specific emergency services (Ambulance 108, Fire 101).",
    ],
    sections: [
      {
        heading: "Structured Crisis Communication",
        body: "Panic causes callers to ramble. Giving location first ensures that even if your mobile battery dies or the line disconnects, dispatchers can immediately send paramedics to the right building and floor.",
      },
    ],
    safetyCheck: "Practise using the 5-Point Emergency Dispatch Simulator in the First-Aid Centre.",
    recommendedNextId: 403,
  },
  {
    id: 403,
    categorySlug: "general-safety",
    categoryName: "General Emergency & First Aid",
    title: "First-Aid for Minor Thermal Burns (20-Min Water Rule)",
    shortDescription:
      "Continuous cool tap water irrigation to halt dermal protein necrosis; why ice, butter, and toothpaste cause harm.",
    minutes: 10,
    xp: 70,
    keyTakeaways: [
      "Irrigate the burn under clean, cool running tap water continuously for 20 minutes.",
      "Remove rings, watches, and tight clothing before tissue swelling starts.",
      "Never apply ice, butter, toothpaste, turmeric, or oils: they trap heat and cause severe infection.",
      "Cover loosely with sterile non-adherent dressing or clean plastic wrap.",
    ],
    sections: [
      {
        heading: "Scientific Rationale for 20-Minute Water Cooling",
        body: "Thermal energy penetrates deep into dermal tissues even after the heat source is removed. Continuous cool running water absorbs residual heat, stops protein denaturation, and preserves viable skin cells. Ice causes vasoconstriction and tissue frostbite.",
      },
    ],
    safetyCheck:
      "In the chemistry lab, locate the emergency eyewash station and verify that cool running water flows freely.",
    recommendedNextId: 404,
  },
  {
    id: 404,
    categorySlug: "general-safety",
    categoryName: "General Emergency & First Aid",
    title: "Smoke Inhalation Recovery & Fresh-Air Triage",
    shortDescription:
      "Fresh air evacuation, semi-upright recovery posture, lateral recovery position for unconscious breathing victims.",
    minutes: 8,
    xp: 60,
    keyTakeaways: [
      "Escort the victim into fresh outdoor air immediately.",
      "Loosen tight collars, ties, belts, and lanyards to reduce respiratory resistance.",
      "Place an unconscious, normally breathing victim in the Recovery Position on their side.",
      "Seek emergency medical evaluation for any persistent coughing, wheezing, or sooty saliva.",
    ],
    sections: [
      {
        heading: "Triage and Airway Management for Smoke Victims",
        body: "Combustion products damage the trachea and alveoli. Carbon monoxide displaces oxygen from hemoglobin. Placing an unconscious breathing victim on their side prevents the tongue or fluids from blocking the upper airway.",
      },
    ],
    safetyCheck:
      "If a classmate is coughing from smoke, sit them upright leaning forward in fresh air; never leave them lying on their back.",
    recommendedNextId: 405,
  },
  {
    id: 405,
    categorySlug: "general-safety",
    categoryName: "General Emergency & First Aid",
    title: "Suspected Fractures: Immobilisation vs Manipulation",
    shortDescription:
      "Supporting injured limbs in the position found; why moving casualties with suspected spinal trauma causes paralysis.",
    minutes: 9,
    xp: 70,
    keyTakeaways: [
      "NEVER move a person with suspected spinal, neck, or pelvic trauma unless they face immediate death from fire or collapse.",
      "Support suspected broken bones in the exact position found using soft padding or folded jackets.",
      "Never attempt to straighten, push back, or align a deformed limb or protruding bone.",
      "Apply cloth-wrapped cold packs to reduce soft-tissue swelling (never bare ice).",
    ],
    sections: [
      {
        heading: "Preventing Secondary Neurological Injury",
        body: "Rough movement of a casualty who has fallen from bleachers or stairs can cause unstable fractured vertebrae to sever the spinal cord, resulting in permanent quadriplegia. Keep the casualty completely still until paramedics arrive with a backboard.",
      },
    ],
    safetyCheck:
      "Instruct injured classmates to remain completely still while you summon the campus health nurse or 108.",
    recommendedNextId: 406,
  },
  {
    id: 406,
    categorySlug: "general-safety",
    categoryName: "General Emergency & First Aid",
    title: "Break-Glass Manual Call Points & Egress Door Safety",
    shortDescription:
      "Operating IOT-MCP-10 call points, magnetic reed door supervision (IOT-DOOR-09), and keeping exit corridors clear.",
    minutes: 7,
    xp: 50,
    keyTakeaways: [
      "Pressing the center of a break-glass call point (IOT-MCP-10) activates campus evacuation sirens instantly.",
      "Fire doors (IOT-DOOR-09) must never be wedged or blocked open with furniture or doorstoppers.",
      "Corridors and stairwells are protected escape routes; blocking them violates life safety codes.",
    ],
    sections: [
      {
        heading: "Physical Infrastructure Supervision",
        body: "Automated magnetic reed switches and manual call points form the first line of campus emergency defense. Wedging fire doors open allows toxic smoke to engulf escape stairwells in under 90 seconds.",
      },
    ],
    safetyCheck:
      "Inspect campus stairwell doors: verify they close and latch securely without wedges.",
    recommendedNextId: 407,
  },
  {
    id: 407,
    categorySlug: "general-safety",
    categoryName: "General Emergency & First Aid",
    title: "Final General Emergency & First-Aid Certification",
    shortDescription:
      "Comprehensive certification across foundational life safety, first-aid protocols, and institutional crisis reporting.",
    minutes: 15,
    xp: 120,
    keyTakeaways: [
      "Comprehensive assessment covering Check-Call-Care, 5-point dispatch, burn care, and spinal precautions.",
      "Earning 80%+ awards the General Emergency & First-Aid certification badge.",
      "All attempts and earned XP are recorded in your persistent student profile.",
    ],
    sections: [
      {
        heading: "Comprehensive First-Aid Certification",
        body: "Complete this certification assessment in the General Emergency & First-Aid Centre to demonstrate comprehensive readiness for institutional and community emergencies.",
      },
    ],
    safetyCheck: "Take the General Emergency Certification Quiz to record your first-aid mastery.",
    recommendedNextId: 1,
  },
];

export function getLessonsByCategory(category: HazardCategorySlug): CurriculumLesson[] {
  return ALL_CURRICULUM_LESSONS.filter((l) => l.categorySlug === category);
}

export function getLessonById(id: number): CurriculumLesson | undefined {
  return ALL_CURRICULUM_LESSONS.find((l) => l.id === id);
}
