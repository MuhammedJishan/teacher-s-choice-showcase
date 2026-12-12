# Test line wrapping for Table IV in 3.50 inches (5040 dxa)

def check_col(title, width_dxa, text_list, pt_size=6.0):
    char_w = 44 if pt_size == 6.0 else 49
    avail_w = width_dxa - 40
    chars_per_line = int(avail_w / char_w)
    print(f"\nCol: {title} (w={width_dxa} dxa, ~{chars_per_line} chars/line at {pt_size}pt):")
    for t in text_list:
        lines = (len(t) + chars_per_line - 1) // chars_per_line if len(t) > chars_per_line else 1
        print(f"  '{t}' ({len(t)} chars) -> ~{lines} lines")

# Col 0: Scenario ID (780 dxa)
check_col("Scenario", 780, [
    "Scenario", "sim-1", "sim-2", "sim-3", "sim-4",
    "sim-quake-1", "sim-quake-2", "sim-flood-1", "sim-flood-2",
    "sim-cyclone-1", "sim-cyclone-2", "sim-med-1", "sim-med-2"
])

# Col 1: Hazard Category (850 dxa)
check_col("Hazard", 850, [
    "Hazard", "Fire Safety", "General Egress", "Fire / Hazmat",
    "Earthquake", "Flash Flood", "River Flood", "Cyclone",
    "Severe Gale", "First Aid", "Mass Casualty"
])

# Col 2: Complexity / Level (650 dxa)
check_col("Level", 650, [
    "Complexity", "Level", "Beginner", "Advanced", "Intermediate"
])

# Col 3: Objective (1800 dxa)
check_col("Objective", 1800, [
    "Primary Objective",
    "Immediate Alarm Pull & Muster",
    "Dynamic Bypass around Stairwell A",
    "Doorway Bottleneck Queue Mgmt",
    "Chemical Fume Hood Containment",
    "Drop-Cover-Hold under Seismic Shock",
    "Aftershock Structural Glass Avoidance",
    "Electrical Cutoff & Vertical Egress",
    "Safe Higher Ground Route Navigation",
    "Interior Shelter & Shutter Securing",
    "Post-Storm Power Line Debris Bypass",
    "Acid Spill Neutralization & Flush",
    "START Triage Prioritization Drill"
])

# Col 4: Execution Mode (960 dxa)
check_col("Mode", 960, [
    "Execution Mode", "Mode",
    "Guided Telemetry", "Interactive Digital Twin",
    "Interactive DT", "Digital Twin", "Guided Telemetry"
])

