/**
 * ReadySphere – Interactive Scenario Configurations
 * Milestone 7.2 – From Theory-Based Drills to Actual Interactive Simulations
 */

import { InteractiveScenarioConfig, SimulatedOccupant } from "./types";

export const DEFAULT_SCIENCE_LAB_OCCUPANTS: SimulatedOccupant[] = [
  {
    id: "occ_player",
    name: "You (Student Avatar)",
    role: "student",
    status: "in_room",
    x: 380,
    y: 360,
    progress: 0,
    isPlayer: true,
    color: "#2563eb",
  },
  {
    id: "occ_1",
    name: "Priya S.",
    role: "student",
    status: "in_room",
    x: 120,
    y: 150,
    progress: 0,
    isPlayer: false,
    color: "#059669",
  },
  {
    id: "occ_2",
    name: "Rohan M.",
    role: "student",
    status: "in_room",
    x: 170,
    y: 160,
    progress: 0,
    isPlayer: false,
    color: "#0891b2",
  },
  {
    id: "occ_3",
    name: "Ananya K.",
    role: "student",
    status: "in_room",
    x: 260,
    y: 340,
    progress: 0,
    isPlayer: false,
    color: "#7c3aed",
  },
  {
    id: "occ_4",
    name: "Vikram D.",
    role: "student",
    status: "in_room",
    x: 340,
    y: 340,
    progress: 0,
    isPlayer: false,
    color: "#d97706",
  },
  {
    id: "occ_5",
    name: "Siddharth T.",
    role: "student",
    status: "in_room",
    x: 130,
    y: 320,
    progress: 0,
    isPlayer: false,
    color: "#db2777",
  },
  {
    id: "occ_6",
    name: "Meera N.",
    role: "student",
    status: "in_room",
    x: 180,
    y: 350,
    progress: 0,
    isPlayer: false,
    color: "#4f46e5",
  },
  {
    id: "occ_7",
    name: "Dr. V. Rao (Lab Instructor)",
    role: "instructor",
    status: "in_room",
    x: 430,
    y: 140,
    progress: 0,
    isPlayer: false,
    color: "#ea580c",
  },
];

export const INTERACTIVE_SCENARIOS: Record<string, InteractiveScenarioConfig> = {
  // 1. Science Lab Fire (Vertical Slice)
  "sim-2": {
    id: "sim-2",
    title: "Science Lab Fire",
    subsystem: "fire",
    difficulty: "Intermediate",
    estimatedMinutes: 9,
    xpReward: 180,
    institutionName: "Alliance University",
    campusName: "Central Campus, Anekal",
    buildingName: "Chemistry Laboratory Block",
    floorName: "Ground Floor",
    startingRoom: "Chemistry Lab 304",
    musterPointName: "Central Lawn Muster Area",
    locationName: "Chemistry Laboratory 304 (Demonstration)",
    isDemonstrationLayout: true,
    occupants: DEFAULT_SCIENCE_LAB_OCCUPANTS,
    briefingSummary:
      "A thermal overrun occurred during an organic solvent distillation in Chemistry Lab 304 on the Ground Floor. The MQ-2 sensor detected dense smoke (310 PPM) and temperature is escalating. You must isolate the ignition source, toggle fume hood ventilation, close the fire containment door, trigger the corridor manual pull station, and guide safe egress of all occupants to the Central Lawn Muster Point.",
    canvasType: "science_lab",
    sensors: [
      {
        sensorId: "IOT-MQ2-304",
        name: "Fume Bench Smoke Sensor",
        type: "MQ-2 Semiconductor",
        model: "MQ-2 Gas & Smoke Detector",
        currentReading: 310,
        unit: "PPM",
        displayReading: "310 PPM",
        status: "critical",
        connectionStatus: "simulated_connected",
        minVal: 20,
        maxVal: 600,
        step: 10,
        description:
          "Measures combustible hydrocarbon fumes, LPG, propane, and dense smoke aerosols.",
        history: [35, 45, 95, 180, 260, 310],
      },
      {
        sensorId: "IOT-DHT22-304",
        name: "Ceiling Thermal Sensor",
        type: "DHT22 Digital Humidity & Temp",
        model: "DHT22 / AM2302",
        currentReading: 58.5,
        unit: "°C",
        displayReading: "58.5°C",
        status: "critical",
        connectionStatus: "simulated_connected",
        minVal: 20,
        maxVal: 90,
        step: 0.5,
        description: "Monitors ceiling heat buildup and convection layer progression.",
        history: [24.0, 24.5, 31.0, 42.0, 52.0, 58.5],
      },
      {
        sensorId: "IOT-DOOR-09",
        name: "Lab Exit Reed Switch",
        type: "Magnetic Contact Sensor",
        model: "MC-38 Magnetic Door Contact",
        currentReading: 0,
        unit: "State",
        displayReading: "OPEN (Ajar)",
        status: "warning",
        connectionStatus: "simulated_connected",
        minVal: 0,
        maxVal: 1,
        step: 1,
        description:
          "Indicates whether the fire barrier door is securely latched to prevent smoke migration into corridor.",
        history: [0, 0, 0, 0, 0],
      },
    ],
    objectives: [
      {
        id: "obj_isolate_burner",
        title: "Isolate Ignition Source",
        description:
          "Turn off the solvent burner / gas valve at Bench 2 to eliminate thermal fuel feed.",
        completed: false,
        requiredForCompletion: true,
        hint: "Click the active Solvent Burner on the laboratory bench.",
      },
      {
        id: "obj_hood_draft",
        title: "Activate Fume Hood Exhaust Draft",
        description: "Engage the high-velocity fume extraction canopy to exhaust solvent fumes.",
        completed: false,
        requiredForCompletion: true,
        hint: "Click the Fume Hood Exhaust station in the upper left corner.",
      },
      {
        id: "obj_close_door",
        title: "Seal Egress Fire Door",
        description:
          "Close the heavy fire door to contain smoke and thermal convection within Lab 304.",
        completed: false,
        requiredForCompletion: true,
        hint: "Click the Lab 304 Egress Door to latch it closed.",
      },
      {
        id: "obj_pull_mcp",
        title: "Trigger Corridor Manual Call Point (MCP)",
        description:
          "Pull IOT-MCP-10 break-glass alarm in the east corridor to broadcast building-wide evacuation.",
        completed: false,
        requiredForCompletion: true,
        hint: "Click the red Manual Call Point (MCP) box mounted outside in the corridor.",
      },
      {
        id: "obj_evacuate_muster",
        title: "Evacuate to Safe Muster Point",
        description:
          "Lead students through North Stairwell A down to the Central Lawn Safe Assembly Zone.",
        completed: false,
        requiredForCompletion: true,
        hint: "Click the Central Lawn Muster Point badge once hazard isolation is complete.",
      },
    ],
    checkpoints: [
      {
        id: "chk_extinguisher_choice",
        prompt:
          "A secondary Class B solvent flame spreads near electrical wiring. Which extinguishing agent should be selected?",
        options: [
          {
            id: "opt_water",
            label: "Class A Water Jet Hose Reel",
            isCorrect: false,
            pointsDelta: -15,
            feedback:
              "CRITICAL HAZARD: Water spreads hydrocarbon solvent fires and creates a severe electrocution shock path!",
          },
          {
            id: "opt_co2",
            label: "Class B/C Carbon Dioxide (CO2) or Dry Chemical Powder",
            isCorrect: true,
            pointsDelta: 20,
            feedback:
              "CORRECT: Carbon dioxide displaces atmospheric oxygen without conductive moisture or residue.",
          },
          {
            id: "opt_blanket",
            label: "Open Windows to Blow Smoke Out",
            isCorrect: false,
            pointsDelta: -10,
            feedback:
              "INCORRECT: Opening windows introduces fresh oxygen draft, feeding backdraft flames.",
          },
        ],
        resolved: false,
      },
    ],
  },

  // 2. Blocked Stairwell (Dynamic Graph Recalculation)
  "sim-3": {
    id: "sim-3",
    title: "Blocked Stairwell",
    subsystem: "fire",
    difficulty: "Intermediate",
    estimatedMinutes: 8,
    xpReward: 180,
    locationName: "Main Building (Demonstration)",
    briefingSummary:
      "Heavy smoke and collapsed ceiling drywall have obstructed North Stairwell A. You must monitor sensor alerts, verify obstruction on the campus evacuation graph, recalculate the secondary route via West Corridor to South Stairwell B using Dijkstra pathfinding, and verify safe arrival at the Ground Concourse.",
    canvasType: "blocked_stairwell",
    sensors: [
      {
        sensorId: "IOT-MQ2-STA",
        name: "North Stairwell Smoke Node",
        type: "MQ-2 Smoke Sensor",
        model: "MQ-2 Optical Particle Sensor",
        currentReading: 420,
        unit: "PPM",
        displayReading: "420 PPM",
        status: "critical",
        connectionStatus: "simulated_connected",
        minVal: 20,
        maxVal: 600,
        step: 10,
        description:
          "Optical detection in North Stairwell A shaft indicating severe smoke logging.",
        history: [40, 90, 180, 320, 420],
      },
      {
        sensorId: "IOT-PIR-302",
        name: "West Corridor Occupancy PIR",
        type: "Passive Infrared PIR",
        model: "HC-SR501 PIR Sensor",
        currentReading: 1,
        unit: "Binary",
        displayReading: "CLEAR / ACTIVE",
        status: "nominal",
        connectionStatus: "simulated_connected",
        minVal: 0,
        maxVal: 1,
        step: 1,
        description:
          "Monitors movement and clear passage through the secondary west wing corridor.",
        history: [1, 1, 1, 1, 1],
      },
    ],
    objectives: [
      {
        id: "obj_detect_stairwell_block",
        title: "Identify Stairwell A Compromise",
        description:
          "Confirm smoke density at North Stairwell A exceeds 350 PPM and mark the node obstructed.",
        completed: false,
        requiredForCompletion: true,
        hint: "Inspect the graph and toggle Stairwell A to blocked if not already set.",
      },
      {
        id: "obj_recalculate_graph",
        title: "Execute Graph Path Recalculation",
        description:
          "Trigger the Dijkstra routing engine to compute optimal alternate path via South Stairwell B.",
        completed: false,
        requiredForCompletion: true,
        hint: "Verify that the active route updates to West Corridor -> Stairwell B -> Lobby.",
      },
      {
        id: "obj_walk_alternate_route",
        title: "Navigate Cohort to Safe Egress",
        description:
          "Guide students along the recalculated secondary corridor to the Ground Assembly Area.",
        completed: false,
        requiredForCompletion: true,
        hint: "Click the Ground Concourse or Muster Point on the graph visualization.",
      },
    ],
    checkpoints: [
      {
        id: "chk_smoke_behavior",
        prompt:
          "When navigating an alternate smoke-hazed corridor, what is the safest movement posture?",
        options: [
          {
            id: "opt_crawl",
            label: "Crawl low on hands and knees keeping head 30-60 cm above floor",
            isCorrect: true,
            pointsDelta: 20,
            feedback:
              "CORRECT: Toxic gases and high thermal convective air rise to the ceiling; clean breathable air remains lowest.",
          },
          {
            id: "opt_sprint",
            label: "Sprint upright with mouth open to evacuate faster",
            isCorrect: false,
            pointsDelta: -20,
            feedback:
              "CRITICAL DANGER: Superheated toxic smoke inhalation at standing level causes incapacitation within seconds.",
          },
        ],
        resolved: false,
      },
    ],
  },

  // 3. Earthquake Classroom Drill
  "sim-quake-1": {
    id: "sim-quake-1",
    title: "Earthquake Classroom Drill",
    subsystem: "earthquake",
    difficulty: "Beginner",
    estimatedMinutes: 5,
    xpReward: 140,
    locationName: "Academic Block Room 204 (Demonstration Layout)",
    briefingSummary:
      "A sudden seismic tremor (ADXL345: 0.38g PGA) strikes while class is in session. The immediate priority is Drop, Cover, and Hold On under heavy desks. Isolate power/gas switches, wait until shaking ceases completely, wedge doors open to prevent frame warping, and exit calmly to the open field.",
    canvasType: "earthquake_classroom",
    sensors: [
      {
        sensorId: "IOT-ADXL345-AC2",
        name: "Structural Accelerometer",
        type: "3-Axis Digital Accelerometer",
        model: "ADXL345 I2C/SPI Sensor",
        currentReading: 0.38,
        unit: "g",
        displayReading: "0.380 g (Strong Tremors)",
        status: "critical",
        connectionStatus: "simulated_connected",
        minVal: 0.0,
        maxVal: 1.0,
        step: 0.02,
        description:
          "Monitors peak ground acceleration (PGA) in horizontal and vertical seismic wave planes.",
        history: [0.01, 0.08, 0.22, 0.38, 0.31, 0.25],
      },
    ],
    objectives: [
      {
        id: "obj_drop_cover_hold",
        title: "Execute Drop, Cover & Hold On",
        description:
          "Take cover under sturdy desks, clasp legs firmly, and protect head and cervical spine.",
        completed: false,
        requiredForCompletion: true,
        hint: "Click your student desk or the 'Drop, Cover & Hold On' button.",
      },
      {
        id: "obj_isolate_power",
        title: "Isolate Electrical & Gas Mains",
        description:
          "Switch off electrical distribution panel to prevent arc flash and post-earthquake electrical fires.",
        completed: false,
        requiredForCompletion: true,
        hint: "Click the Power/Gas isolation panel on the front wall.",
      },
      {
        id: "obj_wedge_door",
        title: "Wedge Open Classroom Door",
        description:
          "Secure the door in an open position before structural shifts distort the door frame shut.",
        completed: false,
        requiredForCompletion: true,
        hint: "Click the Classroom Door to wedge it open.",
      },
      {
        id: "obj_evacuate_open_field",
        title: "Assemble at Open Campus Field",
        description:
          "Once tremors cease, proceed in single file away from building overhangs and glass facades.",
        completed: false,
        requiredForCompletion: true,
        hint: "Click the Open Ground Assembly Area at the bottom of the canvas.",
      },
    ],
    checkpoints: [
      {
        id: "chk_quake_stairs",
        prompt: "During violent ground shaking, what should you NEVER do?",
        options: [
          {
            id: "opt_stairs_rush",
            label: "Rush towards staircases and elevators to exit immediately",
            isCorrect: true,
            pointsDelta: 20,
            feedback:
              "CORRECT: Most earthquake injuries occur from falling debris and stampedes when people attempt to flee buildings while shaking.",
          },
          {
            id: "opt_hold_desk",
            label: "Hold onto the desk legs so the shelter moves with you",
            isCorrect: false,
            pointsDelta: -10,
            feedback:
              "INCORRECT: Holding onto desk legs is the correct technique to stay sheltered.",
          },
        ],
        resolved: false,
      },
    ],
  },

  // 4. Campus Flood Inundation Drill
  "sim-flood-1": {
    id: "sim-flood-1",
    title: "Campus Flood Inundation Drill",
    subsystem: "flood",
    difficulty: "Intermediate",
    estimatedMinutes: 7,
    xpReward: 160,
    locationName: "South Culvert & Stormwater Retention Basin",
    briefingSummary:
      "Torrential monsoon rain (85 mm/hr) has overwhelmed local stormwater swales. The HC-SR04 ultrasonic sensor reports water levels rising past 65 cm at the campus entrance. Students must deploy sandbag barriers, cut basement electrical circuits, clear debris from the auxiliary pump inlet, and initiate vertical evacuation to Level 2 Safe Refuge.",
    canvasType: "campus_flood",
    sensors: [
      {
        sensorId: "IOT-US-FL01",
        name: "Culvert Depth Sensor",
        type: "Ultrasonic Distance / Water Level",
        model: "HC-SR04 Ultrasonic Transducer",
        currentReading: 68,
        unit: "cm",
        displayReading: "68 cm",
        status: "warning",
        connectionStatus: "simulated_connected",
        minVal: 0,
        maxVal: 200,
        step: 5,
        description:
          "Non-contact time-of-flight ultrasonic sensor measuring rising water crest above road datum.",
        history: [10, 22, 40, 55, 68],
      },
      {
        sensorId: "IOT-RAIN-02",
        name: "Tipping Bucket Rain Gauge",
        type: "Pulse Rain Gauge",
        model: "Misol Tipping Bucket Sensor",
        currentReading: 85,
        unit: "mm/hr",
        displayReading: "85 mm/hr (Heavy Inundation)",
        status: "critical",
        connectionStatus: "simulated_connected",
        minVal: 0,
        maxVal: 150,
        step: 5,
        description: "Monitors precipitation intensity and precipitation rate per hour.",
        history: [20, 45, 70, 85],
      },
    ],
    objectives: [
      {
        id: "obj_sandbag_wall",
        title: "Deploy Ground Entrance Sandbags",
        description:
          "Stack sandbags in overlapping staggered bonds at the ground concourse threshold.",
        completed: false,
        requiredForCompletion: true,
        hint: "Click the Sandbag barrier icon at the entrance.",
      },
      {
        id: "obj_isolate_basement_power",
        title: "Isolate Basement Transformer Breaker",
        description:
          "Trip the basement electrical isolator before floodwaters submerge wiring and create electrocution risk.",
        completed: false,
        requiredForCompletion: true,
        hint: "Click the Basement Electrical Breaker panel.",
      },
      {
        id: "obj_clear_storm_drain",
        title: "Clear Drainage Grate & Start Pump",
        description:
          "Remove vegetative debris from the retention basin inlet and activate auxiliary pump.",
        completed: false,
        requiredForCompletion: true,
        hint: "Click the Storm Drain Pump at the culvert sump.",
      },
      {
        id: "obj_vertical_evac",
        title: "Execute Vertical Evacuation to Level 2",
        description:
          "Ascend interior staircase to Level 2 Designated Refuge Area above historic flood line.",
        completed: false,
        requiredForCompletion: true,
        hint: "Click the Level 2 Safe Refuge Area.",
      },
    ],
    checkpoints: [
      {
        id: "chk_moving_water",
        prompt: "Why is walking through fast-moving water higher than 15 cm (6 inches) prohibited?",
        options: [
          {
            id: "opt_water_force",
            label:
              "15 cm of moving water exerts enough hydrodynamic force to sweep an adult off their feet",
            isCorrect: true,
            pointsDelta: 20,
            feedback:
              "CORRECT: As little as 15 cm of rapid water knocks pedestrians down; 30 cm can float passenger vehicles.",
          },
          {
            id: "opt_shoe_wet",
            label: "It ruins school footwear and clothing",
            isCorrect: false,
            pointsDelta: -10,
            feedback:
              "INCORRECT: Personal footwear is trivial compared to fatal drowning or open manhole suction.",
          },
        ],
        resolved: false,
      },
    ],
  },

  // 5. Classroom Evacuation (General Fire Egress)
  "sim-1": {
    id: "sim-1",
    title: "Classroom Evacuation",
    subsystem: "fire",
    difficulty: "Beginner",
    estimatedMinutes: 6,
    xpReward: 120,
    institutionName: "Alliance University",
    campusName: "Central Campus, Anekal",
    buildingName: "Academic Block",
    floorName: "1st Floor",
    startingRoom: "Classroom Room 101",
    musterPointName: "Sports Field Muster Zone",
    locationName: "Academic Block Room 101 (Demonstration)",
    briefingSummary:
      "A fire alarm sounder initiates in Academic Block Room 101. Seal classroom windows and the corridor door to slow smoke migration, evacuate down the primary corridor, and complete student roll-call at the Sports Field muster zone.",
    canvasType: "science_lab",
    sensors: [
      {
        sensorId: "IOT-MQ2-101",
        name: "Corridor Optical Smoke Sensor",
        type: "MQ-2 Gas & Smoke Detector",
        model: "MQ-2 Sensor",
        currentReading: 140,
        unit: "PPM",
        displayReading: "140 PPM",
        status: "warning",
        connectionStatus: "simulated_connected",
        minVal: 20,
        maxVal: 500,
        step: 10,
        description: "Corridor ceiling smoke detection unit.",
        history: [25, 45, 90, 140],
      },
      {
        sensorId: "IOT-DHT22-101",
        name: "Corridor Ambient Thermometer",
        type: "DHT22 Digital Temperature",
        model: "DHT22 Sensor",
        currentReading: 32.0,
        unit: "°C",
        displayReading: "32.0°C",
        status: "nominal",
        connectionStatus: "simulated_connected",
        minVal: 20,
        maxVal: 80,
        step: 0.5,
        description: "Monitors thermal rise along corridor.",
        history: [22, 24, 28, 32],
      },
    ],
    objectives: [
      {
        id: "obj_seal_room",
        title: "Close Classroom Windows & Door",
        description: "Contain the draft by closing windows and doors before departing.",
        completed: false,
        requiredForCompletion: true,
        hint: "Click the Room 101 Windows & Corridor Door seal control.",
      },
      {
        id: "obj_muster_headcount",
        title: "Assemble at Sports Field Muster",
        description: "Reach the perimeter muster zone and verify complete student roll call.",
        completed: false,
        requiredForCompletion: true,
        hint: "Click the Sports Field Muster Zone to verify roll call.",
      },
    ],
    checkpoints: [
      {
        id: "chk_classroom_door_heat",
        prompt:
          "Before opening a closed classroom door during a fire alarm, how should you verify corridor safety?",
        options: [
          {
            id: "opt_back_hand",
            label:
              "Feel the door surface and handle with the back of your hand before opening slightly",
            isCorrect: true,
            pointsDelta: 20,
            feedback:
              "CORRECT: Using the back of your hand prevents involuntary grip reflex burns and warns of superheated corridor gases.",
          },
          {
            id: "opt_fling_open",
            label: "Pull the door wide open immediately to inspect the hallway",
            isCorrect: false,
            pointsDelta: -15,
            feedback:
              "HAZARD: Flinging open a hot door can expose the classroom to toxic smoke and sudden flashover drafts.",
          },
        ],
        resolved: false,
      },
    ],
  },

  // 6. Library Smoke Escape
  "sim-4": {
    id: "sim-4",
    title: "Library Smoke Escape",
    subsystem: "fire",
    difficulty: "Advanced",
    estimatedMinutes: 12,
    xpReward: 250,
    institutionName: "Alliance University",
    campusName: "Central Campus, Anekal",
    buildingName: "Central Library",
    floorName: "2nd Floor Atrium",
    startingRoom: "Library Atrium",
    musterPointName: "East Courtyard",
    locationName: "Central Library (Demonstration)",
    briefingSummary:
      "An electrical stack fire fills the multi-level library atrium with dense smoke. Use emergency illuminated floor directional strips, avoid central open staircases where smoke rises rapidly, and exit via the ground reading room emergency door to the East Courtyard.",
    canvasType: "blocked_stairwell",
    sensors: [
      {
        sensorId: "IOT-MQ2-LIB",
        name: "Atrium Smoke Detector",
        type: "MQ-2 Optical Sensor",
        model: "MQ-2 Sensor",
        currentReading: 380,
        unit: "PPM",
        displayReading: "380 PPM",
        status: "critical",
        connectionStatus: "simulated_connected",
        minVal: 20,
        maxVal: 600,
        step: 10,
        description: "High sensitivity optical beam detector across atrium.",
        history: [40, 120, 240, 380],
      },
    ],
    objectives: [
      {
        id: "obj_avoid_atrium",
        title: "Bypass Atrium Central Stair",
        description:
          "Divert evacuation around the vertical atrium chimney to isolated fire stairs.",
        completed: false,
        requiredForCompletion: true,
        hint: "Flag the smoked Central Open Stair to reroute via the Isolated Fire Stair.",
      },
      {
        id: "obj_library_muster",
        title: "Muster at East Courtyard",
        description: "Conduct headcount at designated library assembly point.",
        completed: false,
        requiredForCompletion: true,
        hint: "After bypassing the atrium stair, click East Courtyard to complete evacuation.",
      },
    ],
    checkpoints: [
      {
        id: "chk_library_atrium_smoke",
        prompt:
          "Why must occupants avoid central open library atrium staircases during an electrical fire?",
        options: [
          {
            id: "opt_chimney_stack",
            label:
              "Open atriums act as vertical chimneys where heated toxic smoke rises and traps occupants",
            isCorrect: true,
            pointsDelta: 20,
            feedback:
              "CORRECT: Buoyant smoke fills multi-story open atriums quickly; enclosed fire-rated stairwells provide protected egress.",
          },
          {
            id: "opt_elevators_instead",
            label: "Because standard passenger elevators are faster than fire stairwells",
            isCorrect: false,
            pointsDelta: -20,
            feedback:
              "CRITICAL DANGER: Never use elevators during a fire; power loss or shaft smoke causes entrapment.",
          },
        ],
        resolved: false,
      },
    ],
  },

  // 7. Campus Seismic Evacuation Drill
  "sim-quake-2": {
    id: "sim-quake-2",
    title: "Campus Seismic Evacuation Drill",
    subsystem: "earthquake",
    difficulty: "Intermediate",
    estimatedMinutes: 8,
    xpReward: 180,
    institutionName: "Alliance University",
    campusName: "Central Campus, Anekal",
    buildingName: "Central Campus Exterior",
    floorName: "Ground Level",
    startingRoom: "Academic Building Exit",
    musterPointName: "Center Ground Athletic Field",
    locationName: "Central Campus Open Athletic Grounds",
    briefingSummary:
      "Post-tremor assessment and safe building evacuation across multi-story buildings avoiding brick parapets and fallen overhead power cables.",
    canvasType: "earthquake_classroom",
    sensors: [
      {
        sensorId: "IOT-ADXL-ATH",
        name: "Campus Ground Seismometer",
        type: "ADXL345 Accelerometer",
        model: "ADXL345 Sensor",
        currentReading: 0.12,
        unit: "g",
        displayReading: "0.120 g (Aftershocks)",
        status: "warning",
        connectionStatus: "simulated_connected",
        minVal: 0,
        maxVal: 1,
        step: 0.01,
        description: "Aftershock detection sensor on campus datum.",
        history: [0.35, 0.22, 0.15, 0.12],
      },
    ],
    objectives: [
      {
        id: "obj_inspect_facade",
        title: "Avoid Building Overhangs & Parapets",
        description: "Maintain 1.5x building height safety perimeter during movement.",
        completed: false,
        requiredForCompletion: true,
        hint: "Inspect the building facade hazard zones to establish the 1.5x safety perimeter.",
      },
      {
        id: "obj_quake_open_field",
        title: "Assemble on Center Ground",
        description: "Report to athletic field away from light poles and high trees.",
        completed: false,
        requiredForCompletion: true,
        hint: "Once the perimeter buffer is verified, click Center Ground Athletic Field.",
      },
    ],
    checkpoints: [
      {
        id: "chk_quake_perimeter",
        prompt:
          "When evacuating past multi-story campus facades during aftershocks, what minimum standoff distance reduces falling masonry risk?",
        options: [
          {
            id: "opt_15x_height",
            label:
              "At least 1.5x the building height clear of parapets, glass facades, and overhead cables",
            isCorrect: true,
            pointsDelta: 20,
            feedback:
              "CORRECT: Debris from cracked cornices, glass curtain walls, and parapets falls outward during aftershocks.",
          },
          {
            id: "opt_hug_wall",
            label:
              "Walk tightly against the exterior brick wall for shelter from falling skyward debris",
            isCorrect: false,
            pointsDelta: -20,
            feedback:
              "CRITICAL HAZARD: The zone immediately next to exterior walls has the highest falling masonry casualty rate.",
          },
        ],
        resolved: false,
      },
    ],
  },

  // 8. Basement Vertical Evacuation
  "sim-flood-2": {
    id: "sim-flood-2",
    title: "Basement Vertical Evacuation",
    subsystem: "flood",
    difficulty: "Advanced",
    estimatedMinutes: 10,
    xpReward: 200,
    institutionName: "Alliance University",
    campusName: "Central Campus, Anekal",
    buildingName: "Engineering Basement Workshop",
    floorName: "Sub-Level B1 → 1st Floor",
    startingRoom: "Mechanical Workshop B1",
    musterPointName: "1st Floor Dry Corridor",
    locationName: "Engineering Basement to Floor 1 High Ground",
    briefingSummary:
      "Rapid water ingress into basement workshop requires immediate isolation of high-voltage machinery and disciplined stair ascent to upper levels.",
    canvasType: "campus_flood",
    sensors: [
      {
        sensorId: "IOT-US-BASE",
        name: "Basement Sump Water Sensor",
        type: "Ultrasonic Depth Sensor",
        model: "HC-SR04 Sensor",
        currentReading: 95,
        unit: "cm",
        displayReading: "95 cm",
        status: "critical",
        connectionStatus: "simulated_connected",
        minVal: 0,
        maxVal: 200,
        step: 5,
        description: "Monitors flooding in subterranean engineering mechanical lab.",
        history: [15, 40, 75, 95],
      },
    ],
    objectives: [
      {
        id: "obj_base_power",
        title: "Cut Machinery Power",
        description: "De-energise 3-phase machinery before water contacts outlets.",
        completed: false,
        requiredForCompletion: true,
        hint: "Click the 3-Phase Machinery Power Isolator in the basement workshop.",
      },
      {
        id: "obj_ascend_first_floor",
        title: "Ascend to 1st Floor High Ground",
        description: "Lead students up fire escape stairs to dry corridor.",
        completed: false,
        requiredForCompletion: true,
        hint: "After isolating machinery power, ascend the fire escape stairs to 1st Floor Dry Corridor.",
      },
    ],
    checkpoints: [
      {
        id: "chk_basement_flood_power",
        prompt:
          "Before moving personnel across a flooding basement mechanical workshop, what is the critical first action?",
        options: [
          {
            id: "opt_cut_3phase",
            label:
              "De-energize 3-phase machinery breakers at the dry upper panel before water reaches live outlets",
            isCorrect: true,
            pointsDelta: 20,
            feedback:
              "CORRECT: Floodwater in contact with live 3-phase equipment creates lethal step-and-touch voltage hazards.",
          },
          {
            id: "opt_wade_fast",
            label: "Wade quickly past energized lathes without touching breakers to save seconds",
            isCorrect: false,
            pointsDelta: -20,
            feedback:
              "CRITICAL DANGER: Energized floodwater can cause fatal electrocution across the entire room.",
          },
        ],
        resolved: false,
      },
    ],
  },

  // 9. Severe Cyclonic Storm Shelter Drill
  "sim-cyclone-1": {
    id: "sim-cyclone-1",
    title: "Severe Cyclonic Storm Shelter Drill",
    subsystem: "cyclone",
    difficulty: "Intermediate",
    estimatedMinutes: 8,
    xpReward: 180,
    institutionName: "Alliance University",
    campusName: "Central Campus, Anekal",
    buildingName: "Academic Quad Auditorium",
    floorName: "Ground Floor Interior Core",
    startingRoom: "Glass Perimeter Lobby",
    musterPointName: "Windowless Reinforced Core Shelter",
    locationName: "Academic Quad Reinforced Auditorium",
    briefingSummary:
      "Category 3 cyclone winds exceed 130 km/h. Secure heavy window shutters, identify and keep clear of the exposed glass perimeter, move occupants into the windowless interior shelter, and complete weather-radio readiness.",
    canvasType: "cyclone_shelter",
    sensors: [
      {
        sensorId: "IOT-WIND-01",
        name: "Roof Anemometer",
        type: "Cup Anemometer",
        model: "Davis 6410 Anemometer",
        currentReading: 135,
        unit: "km/h",
        displayReading: "135 km/h (Gale Force)",
        status: "critical",
        connectionStatus: "simulated_connected",
        minVal: 0,
        maxVal: 250,
        step: 5,
        description: "Roof mounted wind velocity and interior pressure load meter.",
        history: [45, 80, 110, 135],
      },
    ],
    objectives: [
      {
        id: "obj_secure_shutters",
        title: "Lock Heavy Storm Shutters",
        description: "Prevent positive wind pressure breach and window projectile hazards.",
        completed: false,
        requiredForCompletion: true,
        hint: "Lock the heavy steel storm shutters across the exterior glass bays and flag the exposed glass perimeter.",
      },
      {
        id: "obj_shelter_interior",
        title: "Retreat to Windowless Core",
        description:
          "Direct all occupants away from exterior glass into the reinforced ground-floor interior shelter.",
        completed: false,
        requiredForCompletion: true,
        hint: "After storm shutters are locked, move the cohort into the Windowless Interior Core.",
      },
    ],
    checkpoints: [
      {
        id: "chk_cyclone_weather_radio",
        prompt:
          "When the cyclone eye brings a sudden brief calm and your battery weather radio warns of the eyewall's return, what is the safe action?",
        options: [
          {
            id: "opt_stay_interior_radio",
            label:
              "Remain sheltered inside the windowless core with shutters locked and monitor weather radio until official all-clear",
            isCorrect: true,
            pointsDelta: 20,
            feedback:
              "CORRECT: The calm of a cyclone eye is temporary; reverse-direction eyewall gusts strike violently within minutes.",
          },
          {
            id: "opt_exit_during_eye",
            label: "Open the shutters and step outside because roof wind speed dropped temporarily",
            isCorrect: false,
            pointsDelta: -20,
            feedback:
              "CRITICAL HAZARD: Leaving shelter during the eye exposes occupants to the opposite eyewall and flying debris.",
          },
        ],
        resolved: false,
      },
    ],
  },

  // 10. Post-Cyclone Hazard Egress
  "sim-cyclone-2": {
    id: "sim-cyclone-2",
    title: "Post-Cyclone Hazard Egress",
    subsystem: "cyclone",
    difficulty: "Advanced",
    estimatedMinutes: 10,
    xpReward: 220,
    institutionName: "Alliance University",
    campusName: "Central Campus, Anekal",
    buildingName: "Campus Perimeter North Gate Corridor",
    floorName: "Exterior Grounds",
    startingRoom: "Auditorium South Exit",
    musterPointName: "Verified Safe Egress Checkpoint",
    locationName: "Campus Perimeter Road & Athletic Field",
    briefingSummary:
      "Post-cyclone campus egress along perimeter grounds strewn with snapped tree limbs and an energized downed overhead power line. Establish a 10m exclusion perimeter, log fallen-tree road obstructions, and guide cohorts via cleared egress routes.",
    canvasType: "post_cyclone_egress",
    sensors: [
      {
        sensorId: "IOT-PWR-01",
        name: "Perimeter Line Phase Monitor",
        type: "Current Transformer",
        model: "SCT-013 Power Sensor",
        currentReading: 42,
        unit: "Amps",
        displayReading: "42 Amps (ARC FAULT)",
        status: "critical",
        connectionStatus: "simulated_connected",
        minVal: 0,
        maxVal: 100,
        step: 5,
        description: "Detects live arc current on downed perimeter conductors.",
        history: [20, 35, 45, 42],
      },
    ],
    objectives: [
      {
        id: "obj_avoid_downed_lines",
        title: "Establish 10-meter Power Line Buffer",
        description:
          "Isolate the downed electrical conductor zone and keep all personnel at least 10m clear.",
        completed: false,
        requiredForCompletion: true,
        hint: "Establish the 10-meter exclusion perimeter around the downed conductor without approaching the live cable.",
      },
      {
        id: "obj_clear_perimeter",
        title: "Report Route Obstructions",
        description:
          "Log fallen-tree and debris blockages to dispatch and confirm safe perimeter egress.",
        completed: false,
        requiredForCompletion: true,
        hint: "After setting the 10m power line buffer, log fallen tree obstructions and open safe perimeter egress.",
      },
    ],
    checkpoints: [
      {
        id: "chk_post_cyclone_conductor",
        prompt:
          "You encounter a snapped electrical wire resting across a damp campus walkway after the storm. Even if no sparks are visible, what must you assume?",
        options: [
          {
            id: "opt_treat_live_10m",
            label:
              "Treat every downed conductor as energized and maintain at least a 10-meter exclusion buffer until utility lockout",
            isCorrect: true,
            pointsDelta: 20,
            feedback:
              "CORRECT: Wet ground conducts lethal step voltage well beyond the wire contact point; utility lockout is mandatory.",
          },
          {
            id: "opt_move_with_branch",
            label:
              "Push the wire aside using a damp wooden tree branch to clear the sidewalk quickly",
            isCorrect: false,
            pointsDelta: -20,
            feedback:
              "FATAL HAZARD: Wet wood conducts high voltage; never touch or attempt to move a downed power line.",
          },
        ],
        resolved: false,
      },
    ],
  },

  // 11. Science Lab Chemical Smoke Triage
  "sim-med-1": {
    id: "sim-med-1",
    title: "Science Lab Chemical Smoke Triage",
    subsystem: "fire",
    difficulty: "Beginner",
    estimatedMinutes: 6,
    xpReward: 140,
    institutionName: "Alliance University",
    campusName: "Central Campus, Anekal",
    buildingName: "Building B Chemistry Wing",
    floorName: "Ground Floor Lab Corridor",
    startingRoom: "Lab 304B Eyewash Bay",
    musterPointName: "Upwind Fresh-Air Triage Area",
    locationName: "Building B Chemistry Lab Corridor",
    briefingSummary:
      "Solvent vapor release with eye irritation and inhalation exposure. Isolate the chemical vapor source, run the simulated 15-minute continuous eyewash protocol, relocate the casualty upwind to fresh air, and complete symptom triage.",
    canvasType: "chemical_triage",
    sensors: [
      {
        sensorId: "IOT-MQ2-304B",
        name: "Chemical Vapor Sensor",
        type: "MQ-2 Sensor",
        model: "MQ-2 Sensor",
        currentReading: 220,
        unit: "PPM",
        displayReading: "220 PPM",
        status: "critical",
        connectionStatus: "simulated_connected",
        minVal: 20,
        maxVal: 500,
        step: 10,
        description: "Chemical vapor concentration detector.",
        history: [30, 80, 160, 220],
      },
    ],
    objectives: [
      {
        id: "obj_eyewash_flush",
        title: "Flush Eyes at Eyewash Station",
        description:
          "Isolate vapor exposure and complete the simulated 15-minute continuous saline eyewash flush.",
        completed: false,
        requiredForCompletion: true,
        hint: "Isolate the vapor source, activate the eyewash station, and complete the 15-minute simulated flush timer.",
      },
      {
        id: "obj_fresh_air",
        title: "Relocate Patient to Fresh Air",
        description: "Move casualty upwind of chemical vapor plume into the Fresh-Air Triage Zone.",
        completed: false,
        requiredForCompletion: true,
        hint: "After completing the 15-minute flush, move the casualty to the Upwind Fresh-Air Triage Area.",
      },
    ],
    checkpoints: [
      {
        id: "chk_chemical_triage",
        prompt:
          "Following a 15-minute saline eye flush for chemical solvent splash and mild cough, what is the priority next step?",
        options: [
          {
            id: "opt_fresh_air_sds",
            label:
              "Keep casualty upwind in fresh air, document exposed chemical (SDS) & symptoms, and await campus medical/EMS handoff",
            isCorrect: true,
            pointsDelta: 20,
            feedback:
              "CORRECT: Educational simulation supports fresh-air positioning, SDS documentation, and prompt handoff to trained medical responders.",
          },
          {
            id: "opt_return_lab_work",
            label:
              "Send the student straight back inside the lab once eyes stop stinging without medical evaluation",
            isCorrect: false,
            pointsDelta: -15,
            feedback:
              "UNSAFE TRIAGE: Delayed airway irritation and secondary chemical exposure require upwind fresh air and professional assessment.",
          },
        ],
        resolved: false,
      },
    ],
  },

  // 12. Campus Dispatch Emergency Report Drill
  "sim-med-2": {
    id: "sim-med-2",
    title: "Campus Dispatch Emergency Report Drill",
    subsystem: "general",
    difficulty: "Intermediate",
    estimatedMinutes: 7,
    xpReward: 160,
    institutionName: "Alliance University",
    campusName: "Central Campus, Anekal",
    buildingName: "Central Health Centre & Security Control",
    floorName: "Ground Floor Dispatch Desk",
    startingRoom: "Campus Control & Dispatch Desk",
    musterPointName: "Main Gate 1 Responder Staging",
    locationName: "Campus Central Health Centre & Security Desk",
    briefingSummary:
      "Structured 5-point emergency report drill (What, Where, Who, Hazards, Assistance Needed) communicating via Campus Dispatch to emergency services (112) and stationing a staff guide at Main Gate 1.",
    canvasType: "emergency_dispatch",
    sensors: [
      {
        sensorId: "IOT-COMMS-01",
        name: "Campus Repeater Node",
        type: "RF Telemetry Gateway",
        model: "ESP32 LoRa Gateway",
        currentReading: 68,
        unit: "% Link",
        displayReading: "68 % Link (Pre-Priority)",
        status: "warning",
        connectionStatus: "simulated_connected",
        minVal: 0,
        maxVal: 100,
        step: 1,
        description: "Emergency dispatch mesh radio link quality.",
        history: [62, 65, 68],
      },
    ],
    objectives: [
      {
        id: "obj_call_dispatch",
        title: "Deliver 5-Point Emergency Report",
        description:
          "Validate and transmit What, Where, Who, Hazards, and Assistance Needed to simulated 112 dispatch.",
        completed: false,
        requiredForCompletion: true,
        hint: "Complete and validate all 5 structured report fields, review the report preview, and click Transmit Dispatch.",
      },
      {
        id: "obj_guide_responders",
        title: "Dispatch Guide to Campus Gate",
        description:
          "Station staff at Main Gate 1 to unlock access and direct arriving emergency vehicles.",
        completed: false,
        requiredForCompletion: true,
        hint: "After transmitting the 5-point report, assign a staff escort at Main Gate 1.",
      },
    ],
    checkpoints: [
      {
        id: "chk_dispatch_protocol",
        prompt:
          "Once your 5-point report is confirmed by 112 dispatch, why is assigning a dedicated staff guide at Main Gate 1 essential?",
        options: [
          {
            id: "opt_escort_gate1",
            label:
              "To unlock perimeter gates, keep access lanes clear, and direct ambulances/fire tenders straight to the exact block",
            isCorrect: true,
            pointsDelta: 20,
            feedback:
              "CORRECT: Gate marshalling prevents critical multi-minute campus navigation delays for external responders.",
          },
          {
            id: "opt_leave_gate_unattended",
            label:
              "No guide is needed because municipal emergency crews already have internal building door codes",
            isCorrect: false,
            pointsDelta: -20,
            feedback:
              "DELAY HAZARD: Locked campus barriers and multi-block layouts routinely delay unescorted responders.",
          },
        ],
        resolved: false,
      },
    ],
  },
};

export function getInteractiveScenario(id: string): InteractiveScenarioConfig {
  const base = INTERACTIVE_SCENARIOS[id] || INTERACTIVE_SCENARIOS["sim-2"];
  const cloned: InteractiveScenarioConfig = JSON.parse(JSON.stringify(base));

  // Ensure strictly consistent building & facility metadata across the entire simulation
  if (!cloned.institutionName) cloned.institutionName = "Alliance University";
  if (!cloned.campusName) cloned.campusName = "Central Campus, Anekal";
  if (!cloned.buildingName) {
    cloned.buildingName =
      cloned.canvasType === "science_lab"
        ? "Chemistry Laboratory Block"
        : cloned.canvasType === "blocked_stairwell"
          ? "Academic & Laboratory Concourse"
          : cloned.canvasType === "earthquake_classroom"
            ? "Academic Block 2"
            : "Campus Civil & Hydraulic Infrastructure";
  }
  if (!cloned.floorName) cloned.floorName = "Ground Floor";
  if (!cloned.startingRoom) cloned.startingRoom = cloned.locationName || "Chemistry Lab 304";
  if (!cloned.musterPointName) cloned.musterPointName = "Central Lawn Muster Area";
  cloned.isDemonstrationLayout = true;

  if (!cloned.occupants || cloned.occupants.length === 0) {
    cloned.occupants = JSON.parse(JSON.stringify(DEFAULT_SCIENCE_LAB_OCCUPANTS));
  }

  return cloned;
}

const SCENARIO_BY_TITLE_MAP = new Map<string, InteractiveScenarioConfig>();
for (const scenario of Object.values(INTERACTIVE_SCENARIOS)) {
  SCENARIO_BY_TITLE_MAP.set(scenario.title.toLowerCase().trim(), scenario);
}

/**
 * Resolves the configured xpReward for a simulation scenario by its title.
 */
export function getScenarioXpReward(scenarioName: string): number {
  const normalized = scenarioName.toLowerCase().trim();
  const exact = SCENARIO_BY_TITLE_MAP.get(normalized);
  if (exact) return exact.xpReward;

  for (const [title, scenario] of SCENARIO_BY_TITLE_MAP.entries()) {
    if (title.includes(normalized) || normalized.includes(title)) {
      return scenario.xpReward;
    }
  }

  return 100;
}

/**
 * Calculates simulation XP earned from a scenario's configured xpReward and completion score.
 */
export function calculateSimulationXp(scenarioName: string, score: number): number {
  const xpReward = getScenarioXpReward(scenarioName);
  return Math.round((score / 100) * xpReward);
}
