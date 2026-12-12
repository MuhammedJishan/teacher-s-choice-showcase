export function FireExtinguisherIllustration({ className = "" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 400 240"
      className={`h-full w-full select-none ${className}`}
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
    >
      <defs>
        <linearGradient id="extBg" x1="0" y1="0" x2="400" y2="240" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#0f172a" />
          <stop offset="100%" stopColor="#1e293b" />
        </linearGradient>
        <linearGradient
          id="extCylinder"
          x1="120"
          y1="60"
          x2="180"
          y2="210"
          gradientUnits="userSpaceOnUse"
        >
          <stop offset="0%" stopColor="#ef4444" />
          <stop offset="50%" stopColor="#dc2626" />
          <stop offset="100%" stopColor="#991b1b" />
        </linearGradient>
        <linearGradient
          id="flameGrad"
          x1="310"
          y1="120"
          x2="350"
          y2="210"
          gradientUnits="userSpaceOnUse"
        >
          <stop offset="0%" stopColor="#fef08a" />
          <stop offset="40%" stopColor="#f97316" />
          <stop offset="100%" stopColor="#dc2626" />
        </linearGradient>
        <pattern id="extGrid" width="20" height="20" patternUnits="userSpaceOnUse">
          <path
            d="M 20 0 L 0 0 0 20"
            fill="none"
            stroke="#334155"
            strokeWidth="0.5"
            opacity="0.3"
          />
        </pattern>
      </defs>

      {/* Background */}
      <rect width="400" height="240" fill="url(#extBg)" />
      <rect width="400" height="240" fill="url(#extGrid)" />

      {/* Banner Tag */}
      <rect
        x="16"
        y="14"
        width="168"
        height="20"
        rx="4"
        fill="#3b82f6"
        fillOpacity="0.2"
        stroke="#60a5fa"
        strokeWidth="1"
      />
      <text x="24" y="28" fill="#93c5fd" fontSize="9" fontWeight="bold" letterSpacing="0.5">
        P.A.S.S. TECHNIQUE GUIDE
      </text>

      {/* Target Flame */}
      <path
        d="M 330 210 C 300 210 295 180 310 160 C 315 140 330 130 330 110 C 340 130 365 145 365 175 C 365 200 350 210 330 210 Z"
        fill="url(#flameGrad)"
      />
      <circle cx="330" cy="195" r="8" fill="#fef08a" />
      <ellipse cx="330" cy="214" rx="30" ry="6" fill="#ef4444" fillOpacity="0.25" />

      {/* Sweep Arc & Aim Target */}
      <path
        d="M 185 130 Q 250 170 310 195"
        stroke="#38bdf8"
        strokeWidth="3"
        strokeDasharray="5,4"
        strokeLinecap="round"
      />
      <circle
        cx="330"
        cy="195"
        r="14"
        stroke="#38bdf8"
        strokeWidth="1.5"
        strokeDasharray="3,3"
        fill="none"
      />
      <text x="330" y="230" fill="#38bdf8" fontSize="9" textAnchor="middle" fontWeight="bold">
        SWEEP AT BASE
      </text>

      {/* Fire Extinguisher Body */}
      <rect
        x="120"
        y="75"
        width="55"
        height="135"
        rx="14"
        fill="url(#extCylinder)"
        stroke="#f87171"
        strokeWidth="1.5"
      />
      {/* Label band */}
      <rect x="120" y="110" width="55" height="50" fill="#ffffff" />
      <text x="147" y="125" fill="#dc2626" fontSize="8" fontWeight="900" textAnchor="middle">
        ABC DRY
      </text>
      <text x="147" y="136" fill="#1e293b" fontSize="7" fontWeight="bold" textAnchor="middle">
        CHEMICAL
      </text>
      <text x="147" y="150" fill="#0284c7" fontSize="6" fontWeight="bold" textAnchor="middle">
        P.A.S.S. READY
      </text>

      {/* Valve & Handle */}
      <rect x="138" y="52" width="18" height="23" fill="#64748b" rx="3" />
      {/* Lever */}
      <path d="M 132 54 L 165 42 L 165 48 L 138 58 Z" fill="#94a3b8" />
      {/* Pressure Gauge */}
      <circle cx="132" cy="62" r="6" fill="#e2e8f0" stroke="#475569" strokeWidth="1" />
      <circle cx="132" cy="62" r="2" fill="#22c55e" />
      {/* Pull Pin & Ring */}
      <circle cx="156" cy="56" r="4" stroke="#fbbf24" strokeWidth="1.5" fill="none" />

      {/* Hose & Nozzle */}
      <path
        d="M 152 64 C 180 70 190 100 185 130"
        stroke="#0f172a"
        strokeWidth="5"
        fill="none"
        strokeLinecap="round"
      />
      <rect
        x="180"
        y="124"
        width="10"
        height="14"
        rx="2"
        fill="#475569"
        transform="rotate(25 180 124)"
      />

      {/* Instructional Step Cards */}
      <g transform="translate(16, 50)">
        <rect width="86" height="38" rx="6" fill="#1e293b" stroke="#334155" strokeWidth="1" />
        <text x="8" y="15" fill="#f87171" fontSize="10" fontWeight="900">
          1. PULL
        </text>
        <text x="8" y="29" fill="#94a3b8" fontSize="8">
          Remove safety pin
        </text>

        <g transform="translate(0, 44)">
          <rect width="86" height="38" rx="6" fill="#1e293b" stroke="#334155" strokeWidth="1" />
          <text x="8" y="15" fill="#38bdf8" fontSize="10" fontWeight="900">
            2. AIM
          </text>
          <text x="8" y="29" fill="#94a3b8" fontSize="8">
            Low at fire base
          </text>
        </g>

        <g transform="translate(0, 88)">
          <rect width="86" height="38" rx="6" fill="#1e293b" stroke="#334155" strokeWidth="1" />
          <text x="8" y="15" fill="#fbbf24" fontSize="10" fontWeight="900">
            3. SQUEEZE
          </text>
          <text x="8" y="29" fill="#94a3b8" fontSize="8">
            Discharge handle
          </text>
        </g>

        <g transform="translate(0, 132)">
          <rect width="86" height="38" rx="6" fill="#1e293b" stroke="#334155" strokeWidth="1" />
          <text x="8" y="15" fill="#4ade80" fontSize="10" fontWeight="900">
            4. SWEEP
          </text>
          <text x="8" y="29" fill="#94a3b8" fontSize="8">
            Side to side
          </text>
        </g>
      </g>
    </svg>
  );
}

export function CorridorSmokeIllustration({ className = "" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 400 240"
      className={`h-full w-full select-none ${className}`}
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
    >
      <defs>
        <linearGradient
          id="corridorWall"
          x1="0"
          y1="0"
          x2="400"
          y2="240"
          gradientUnits="userSpaceOnUse"
        >
          <stop offset="0%" stopColor="#090d16" />
          <stop offset="100%" stopColor="#1e293b" />
        </linearGradient>
        <linearGradient
          id="smokeCloud"
          x1="200"
          y1="0"
          x2="200"
          y2="130"
          gradientUnits="userSpaceOnUse"
        >
          <stop offset="0%" stopColor="#475569" stopOpacity="0.9" />
          <stop offset="60%" stopColor="#334155" stopOpacity="0.75" />
          <stop offset="100%" stopColor="#1e293b" stopOpacity="0" />
        </linearGradient>
        <linearGradient
          id="exitGlow"
          x1="200"
          y1="40"
          x2="200"
          y2="90"
          gradientUnits="userSpaceOnUse"
        >
          <stop offset="0%" stopColor="#22c55e" stopOpacity="0.4" />
          <stop offset="100%" stopColor="#22c55e" stopOpacity="0" />
        </linearGradient>
      </defs>

      {/* Corridor Floor & Walls */}
      <rect width="400" height="240" fill="url(#corridorWall)" />

      {/* Perspective Wall Lines */}
      <polygon points="0,0 120,70 120,180 0,240" fill="#0f172a" stroke="#334155" strokeWidth="1" />
      <polygon
        points="400,0 280,70 280,180 400,240"
        fill="#0f172a"
        stroke="#334155"
        strokeWidth="1"
      />
      {/* End of Hallway / Door Frame */}
      <rect
        x="120"
        y="70"
        width="160"
        height="110"
        fill="#020617"
        stroke="#38bdf8"
        strokeWidth="1.5"
      />

      {/* Door 1 Frame */}
      <rect
        x="165"
        y="88"
        width="70"
        height="92"
        fill="#0f172a"
        stroke="#22c55e"
        strokeWidth="1.5"
        rx="2"
      />
      <circle cx="225" cy="136" r="3" fill="#22c55e" />

      {/* Exit Sign with Glow */}
      <rect x="175" y="74" width="50" height="12" rx="2" fill="#16a34a" />
      <text
        x="200"
        y="83"
        fill="#ffffff"
        fontSize="8"
        fontWeight="bold"
        textAnchor="middle"
        letterSpacing="1"
      >
        EXIT · DOOR 1
      </text>
      <circle cx="200" cy="80" r="30" fill="url(#exitGlow)" />

      {/* Smoke Layer Upper Half */}
      <rect x="0" y="0" width="400" height="125" fill="url(#smokeCloud)" />
      {/* Smoke Clouds */}
      <ellipse cx="80" cy="45" rx="65" ry="30" fill="#64748b" fillOpacity="0.5" />
      <ellipse cx="220" cy="35" rx="85" ry="32" fill="#475569" fillOpacity="0.6" />
      <ellipse cx="340" cy="50" rx="70" ry="28" fill="#64748b" fillOpacity="0.5" />

      {/* Flashing Sensor Beacon in Smoke */}
      <circle cx="200" cy="22" r="5" fill="#ef4444" />
      <circle
        cx="200"
        cy="22"
        r="14"
        stroke="#ef4444"
        strokeWidth="1"
        strokeDasharray="3,3"
        fill="none"
        opacity="0.6"
      />
      <text x="220" y="25" fill="#fca5a5" fontSize="8" fontWeight="bold">
        MQ-2 DETECT: SMOKE
      </text>

      {/* Low-Crawl Safety Clearance Plane (<60cm) */}
      <line
        x1="0"
        y1="140"
        x2="400"
        y2="140"
        stroke="#22c55e"
        strokeWidth="1.5"
        strokeDasharray="6,4"
      />
      <rect
        x="14"
        y="146"
        width="130"
        height="18"
        rx="4"
        fill="#065f46"
        fillOpacity="0.6"
        stroke="#22c55e"
        strokeWidth="1"
      />
      <text x="22" y="159" fill="#86efac" fontSize="8" fontWeight="bold">
        SAFE LOW-CRAWL ZONE (COOL AIR)
      </text>

      {/* Egress Floor Path Markers */}
      <path
        d="M 60 215 L 140 185 L 185 160 L 200 135"
        stroke="#22c55e"
        strokeWidth="3"
        strokeDasharray="8,5"
        fill="none"
      />
      <path
        d="M 340 215 L 260 185 L 215 160 L 200 135"
        stroke="#22c55e"
        strokeWidth="3"
        strokeDasharray="8,5"
        fill="none"
      />

      {/* Crawl Figure Silhouette */}
      <g transform="translate(180, 180)">
        <ellipse cx="20" cy="18" rx="14" ry="7" fill="#38bdf8" />
        <circle cx="36" cy="14" r="5" fill="#38bdf8" />
        <line
          x1="10"
          y1="19"
          x2="0"
          y2="28"
          stroke="#38bdf8"
          strokeWidth="3"
          strokeLinecap="round"
        />
        <line
          x1="28"
          y1="21"
          x2="35"
          y2="28"
          stroke="#38bdf8"
          strokeWidth="3"
          strokeLinecap="round"
        />
        <text x="20" y="38" fill="#38bdf8" fontSize="7" textAnchor="middle" fontWeight="bold">
          STAY LOW
        </text>
      </g>
    </svg>
  );
}

export function CampusSafetyReviewIllustration({ className = "" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 400 240"
      className={`h-full w-full select-none ${className}`}
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
    >
      <defs>
        <linearGradient
          id="reviewBg"
          x1="0"
          y1="0"
          x2="400"
          y2="240"
          gradientUnits="userSpaceOnUse"
        >
          <stop offset="0%" stopColor="#0f172a" />
          <stop offset="100%" stopColor="#1e3a8a" />
        </linearGradient>
      </defs>

      {/* Background */}
      <rect width="400" height="240" fill="url(#reviewBg)" />

      {/* Protocol Audit Clipboard */}
      <rect
        x="50"
        y="30"
        width="160"
        height="180"
        rx="10"
        fill="#ffffff"
        stroke="#94a3b8"
        strokeWidth="2"
      />
      {/* Clip */}
      <rect
        x="105"
        y="20"
        width="50"
        height="18"
        rx="4"
        fill="#475569"
        stroke="#334155"
        strokeWidth="1.5"
      />
      <circle cx="130" cy="28" r="3" fill="#cbd5e1" />

      {/* Clipboard Header */}
      <text x="65" y="60" fill="#0f172a" fontSize="10" fontWeight="900">
        ALLIANCE CAMPUS AUDIT
      </text>
      <text x="65" y="72" fill="#64748b" fontSize="7">
        Central Campus · Term Safety Review
      </text>

      {/* Audit Rows with Checkmarks */}
      {[
        { label: "Corridor Egress Clearance", y: 95 },
        { label: "Extinguisher Inspection Tags", y: 120 },
        { label: "Simulated SOS Signal Test", y: 145 },
        { label: "Muster Roster Verification", y: 170 },
      ].map((item, idx) => (
        <g key={idx}>
          <circle cx="75" cy={item.y} r="8" fill="#dcfce7" stroke="#16a34a" strokeWidth="1" />
          <path
            d={`M 72 ${item.y} L 74 ${item.y + 3} L 78 ${item.y - 3}`}
            stroke="#16a34a"
            strokeWidth="1.5"
            strokeLinecap="round"
            strokeLinejoin="round"
            fill="none"
          />
          <text x="90" y={item.y + 3} fill="#1e293b" fontSize="8" fontWeight="600">
            {item.label}
          </text>
        </g>
      ))}

      {/* Right Column: Campus Safety Shield & Metrics */}
      <g transform="translate(240, 40)">
        {/* Shield Icon */}
        <polygon
          points="65,10 115,28 115,80 65,110 15,80 15,28"
          fill="#1e3a8a"
          stroke="#60a5fa"
          strokeWidth="2"
        />
        <path
          d="M 45 55 L 60 70 L 88 42"
          stroke="#60a5fa"
          strokeWidth="4"
          strokeLinecap="round"
          strokeLinejoin="round"
          fill="none"
        />
        <text x="65" y="125" fill="#ffffff" fontSize="11" fontWeight="bold" textAnchor="middle">
          NFPA 101 READY
        </text>

        {/* Small Data Card */}
        <rect
          x="0"
          y="136"
          width="130"
          height="34"
          rx="6"
          fill="#0f172a"
          stroke="#334155"
          strokeWidth="1"
        />
        <text x="10" y="150" fill="#94a3b8" fontSize="8">
          FACULTY COMMITTEE
        </text>
        <text x="10" y="162" fill="#38bdf8" fontSize="8" fontWeight="bold">
          Protocols Synchronised
        </text>
      </g>
    </svg>
  );
}

export function EvacuationMusterIllustration({ className = "" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 400 240"
      className={`h-full w-full select-none ${className}`}
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
    >
      <defs>
        <linearGradient
          id="musterBg"
          x1="0"
          y1="0"
          x2="400"
          y2="240"
          gradientUnits="userSpaceOnUse"
        >
          <stop offset="0%" stopColor="#064e3b" />
          <stop offset="100%" stopColor="#0f172a" />
        </linearGradient>
      </defs>

      {/* Ground & Field */}
      <rect width="400" height="240" fill="url(#musterBg)" />

      {/* Distant Campus Building Silhouette */}
      <polygon
        points="20,110 80,110 80,140 140,140 140,90 200,90 200,140 220,140 220,160 20,160"
        fill="#0f172a"
        opacity="0.6"
      />
      <line
        x1="0"
        y1="160"
        x2="400"
        y2="160"
        stroke="#10b981"
        strokeWidth="2"
        strokeDasharray="4,4"
      />

      {/* Safe Perimeter Indicator */}
      <text x="80" y="152" fill="#6ee7b7" fontSize="8" fontWeight="bold">
        SAFE PERIMETER (100FT CLEARANCE)
      </text>

      {/* Muster Zone Signpost */}
      <g transform="translate(280, 50)">
        <rect x="22" y="50" width="6" height="110" fill="#94a3b8" rx="2" />
        <rect
          x="0"
          y="0"
          width="105"
          height="52"
          rx="8"
          fill="#16a34a"
          stroke="#ffffff"
          strokeWidth="2"
        />
        <text x="52" y="18" fill="#ffffff" fontSize="9" fontWeight="900" textAnchor="middle">
          MUSTER POINT
        </text>
        <text x="52" y="32" fill="#dcfce7" fontSize="8" fontWeight="bold" textAnchor="middle">
          ASSEMBLY ZONE
        </text>
        <text x="52" y="44" fill="#ffffff" fontSize="7" textAnchor="middle">
          ALLIANCE CENTRAL
        </text>
      </g>

      {/* Cohort Muster Markers */}
      <g transform="translate(30, 165)">
        {/* Section A */}
        <rect
          x="0"
          y="0"
          width="70"
          height="45"
          rx="6"
          fill="#0f172a"
          stroke="#10b981"
          strokeWidth="1"
        />
        <text x="8" y="16" fill="#34d399" fontSize="9" fontWeight="bold">
          COHORT A
        </text>
        <text x="8" y="28" fill="#94a3b8" fontSize="7">
          Roll Call: 32 / 32
        </text>
        <circle cx="58" cy="18" r="5" fill="#16a34a" />

        {/* Section B */}
        <rect
          x="80"
          y="0"
          width="70"
          height="45"
          rx="6"
          fill="#0f172a"
          stroke="#10b981"
          strokeWidth="1"
        />
        <text x="88" y="16" fill="#34d399" fontSize="9" fontWeight="bold">
          COHORT B
        </text>
        <text x="88" y="28" fill="#94a3b8" fontSize="7">
          Roll Call: 28 / 28
        </text>
        <circle cx="138" cy="18" r="5" fill="#16a34a" />

        {/* Section C */}
        <rect
          x="160"
          y="0"
          width="70"
          height="45"
          rx="6"
          fill="#0f172a"
          stroke="#10b981"
          strokeWidth="1"
        />
        <text x="168" y="16" fill="#34d399" fontSize="9" fontWeight="bold">
          FACULTY
        </text>
        <text x="168" y="28" fill="#94a3b8" fontSize="7">
          Command Post
        </text>
        <circle cx="218" cy="18" r="5" fill="#3b82f6" />
      </g>
    </svg>
  );
}
