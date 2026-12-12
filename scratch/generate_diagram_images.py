# Generate architectural and workflow diagrams as high-resolution PNG images using Pillow
import os
from PIL import Image, ImageDraw, ImageFont

def draw_rounded_rect(draw, bbox, fill, outline, width=2, radius=12):
    draw.rounded_rectangle(bbox, radius=radius, fill=fill, outline=outline, width=width)

def generate_all_diagrams():
    out_dir = 'docs/report/screenshots'
    os.makedirs(out_dir, exist_ok=True)
    
    # -------------------------------------------------------------
    # 1. Figure 4.1: ReadySphere High-Level System Architecture
    # -------------------------------------------------------------
    w, h = 1400, 850
    img = Image.new('RGB', (w, h), color='#F8FAFC')
    d = ImageDraw.Draw(img)
    
    # Header
    draw_rounded_rect(d, (30, 20, w-30, 80), fill='#0F172A', outline='#1E293B')
    d.text((50, 38), "ReadySphere High-Level System Architecture and Component Layers", fill='#FFFFFF')
    
    # Layer 1: Client-Side Presentation Tier
    draw_rounded_rect(d, (50, 110, w-50, 220), fill='#FFFFFF', outline='#3B82F6', width=2)
    d.text((70, 125), "CLIENT-SIDE PRESENTATION & USER EXPERIENCE TIER", fill='#1D4ED8')
    d.text((70, 160), "• React 19 UI Shell with Concurrent Rendering         • Tailwind CSS 4 & tw-animate-css Design Tokens", fill='#334155')
    d.text((70, 185), "• Radix UI Accessible Primitives (Dialog, Tabs, Nav)   • Lucide React Iconography & Recharts Visualizations", fill='#334155')
    
    # Down arrow
    d.line([(w//2, 220), (w//2, 250)], fill='#64748B', width=3)
    d.polygon([(w//2-8, 245), (w//2+8, 245), (w//2, 255)], fill='#64748B')
    
    # Layer 2: Routing & Application State
    draw_rounded_rect(d, (50, 260, w-50, 370), fill='#FFFFFF', outline='#6366F1', width=2)
    d.text((70, 275), "APPLICATION LOGIC, SECURITY & STATE MANAGEMENT TIER", fill='#4338CA')
    d.text((70, 310), "• TanStack Router: Type-Safe File-Based Route Tree (/student, /teacher, /admin, /onboarding)", fill='#334155')
    d.text((70, 335), "• Role-Based Route Guards (<RequireAuth>)            • Canonical Multi-Hazard Curriculum State Store", fill='#334155')
    
    # Split arrow
    d.line([(w//2, 370), (w//2, 400)], fill='#64748B', width=3)
    d.line([(350, 400), (w-350, 400)], fill='#64748B', width=3)
    d.line([(350, 400), (350, 420)], fill='#64748B', width=3)
    d.polygon([(350-8, 415), (350+8, 415), (350, 425)], fill='#64748B')
    d.line([(w-350, 400), (w-350, 420)], fill='#64748B', width=3)
    d.polygon([(w-350-8, 415), (w-350+8, 415), (w-350, 425)], fill='#64748B')
    
    # Left Engine: 2D Simulation Engine
    draw_rounded_rect(d, (50, 430, 680, 590), fill='#FFFFFF', outline='#059669', width=2)
    d.text((70, 445), "2D EVACUATION SIMULATION ENGINE (Pure TypeScript)", fill='#047857')
    d.text((70, 480), "• 50x27 Cell Discretized Grid (20px cells, 1000x540 canvas)", fill='#334155')
    d.text((70, 505), "• Multi-Source BFS Distance Transform from Active Muster Exits", fill='#334155')
    d.text((70, 530), "• Normalized 2D Gradient Vector Field for Continuous Steering", fill='#334155')
    d.text((70, 555), "• Dynamic Dijkstra Shortest Path Engine (Active Bypass Rerouting)", fill='#334155')
    
    # Right Engine: Virtual IoT Telemetry Hub
    draw_rounded_rect(d, (720, 430, w-50, 590), fill='#FFFFFF', outline='#D97706', width=2)
    d.text((740, 445), "VIRTUAL IOT CAMPUS TELEMETRY BUS (Software-Defined)", fill='#B45309')
    d.text((740, 480), "• 10 Virtual Nodes (Chemistry Lab, Dining Hall, Library, Basement)", fill='#334155')
    d.text((740, 505), "• Simulated MQ-2 Smoke, DHT22 Heat, ADXL345 PGA, HC-SR04 Flood", fill='#334155')
    d.text((740, 530), "• Real-Time Parameter Telemetry Sliders & Alert Threshold Evaluator", fill='#334155')
    d.text((740, 555), "• Event-Driven Dispatcher triggering Visual Banners & Audio Siren", fill='#334155')
    
    # Merge down
    d.line([(350, 590), (350, 620)], fill='#64748B', width=3)
    d.line([(w-350, 590), (w-350, 620)], fill='#64748B', width=3)
    d.line([(350, 620), (w-350, 620)], fill='#64748B', width=3)
    d.line([(w//2, 620), (w//2, 640)], fill='#64748B', width=3)
    d.polygon([(w//2-8, 635), (w//2+8, 635), (w//2, 645)], fill='#64748B')
    
    # Layer 4: Resilient Persistence Tier
    draw_rounded_rect(d, (50, 650, w-50, 810), fill='#FFFFFF', outline='#DC2626', width=2)
    d.text((70, 665), "RESILIENT DUAL-TIER DATA PERSISTENCE & COMPATIBILITY LAYER", fill='#B91C1C')
    d.text((70, 700), "• Guest Mode (Offline First): Isolated browser sessionStorage ('readysphere_guest_progress_v1') with 100% reload fidelity", fill='#334155')
    d.text((70, 725), "• Cloud PostgreSQL Client: Supabase JS client with Row Level Security (RLS) policies enforcing multi-tenant isolation", fill='#334155')
    d.text((70, 750), "• Graceful Fallback Handler: Catches PostgreSQL code 42703 (undefined column 'institution_id') and safely degrades to unscoped queries", fill='#334155')
    d.text((70, 775), "• Immutable Records: Security Definer triggers preventing retroactive tampering of student quiz and simulation audit logs", fill='#334155')
    
    img.save(os.path.join(out_dir, 'fig_4_1_architecture.png'))
    print("Saved fig_4_1_architecture.png")

    # -------------------------------------------------------------
    # 2. Figure 6.1: Design Thinking 5-Stage Framework
    # -------------------------------------------------------------
    w, h = 1400, 450
    img = Image.new('RGB', (w, h), color='#F8FAFC')
    d = ImageDraw.Draw(img)
    
    draw_rounded_rect(d, (30, 20, w-30, 80), fill='#0F172A', outline='#1E293B')
    d.text((50, 38), "Design Thinking 5-Stage Methodology Applied to ReadySphere", fill='#FFFFFF')
    
    stages = [
        ("1. EMPATHIZE", "#3B82F6", ["Deep analysis of", "student panic,", "teacher workload,", "& admin costs"]),
        ("2. DEFINE", "#6366F1", ["Crystallize core", "problem statements", "for dynamic egress", "& assessment"]),
        ("3. IDEATE", "#8B5CF6", ["Brainstorm browser-", "native 2D canvas,", "virtual IoT bus, &", "guest fallback"]),
        ("4. PROTOTYPE", "#059669", ["Build React 19 UI,", "pure TS flow fields,", "Dijkstra routing, &", "Supabase RLS"]),
        ("5. TEST", "#D97706", ["186 Vitest tests,", "zero TS errors,", "CDP browser runs, &", "scenario audits"])
    ]
    
    box_w = 230
    gap = 35
    start_x = 55
    y_top = 120
    box_h = 240
    
    for i, (title, color, desc_lines) in enumerate(stages):
        x0 = start_x + i * (box_w + gap)
        x1 = x0 + box_w
        draw_rounded_rect(d, (x0, y_top, x1, y_top + box_h), fill='#FFFFFF', outline=color, width=3)
        draw_rounded_rect(d, (x0, y_top, x1, y_top + 45), fill=color, outline=color)
        d.text((x0 + 15, y_top + 12), title, fill='#FFFFFF')
        
        for idx, line in enumerate(desc_lines):
            d.text((x0 + 15, y_top + 65 + idx * 30), line, fill='#334155')
            
        if i < len(stages) - 1:
            # Arrow
            arr_x = x1 + 8
            d.line([(arr_x, y_top + box_h//2), (arr_x + 18, y_top + box_h//2)], fill='#64748B', width=3)
            d.polygon([(arr_x + 18, y_top + box_h//2 - 6), (arr_x + 18, y_top + box_h//2 + 6), (arr_x + 25, y_top + box_h//2)], fill='#64748B')
            
    # Feedback loop line
    d.line([(start_x + box_w//2, y_top + box_h + 20), (start_x + 4 * (box_w + gap) + box_w//2, y_top + box_h + 20)], fill='#94A3B8', width=2)
    d.line([(start_x + 4 * (box_w + gap) + box_w//2, y_top + box_h), (start_x + 4 * (box_w + gap) + box_w//2, y_top + box_h + 20)], fill='#94A3B8', width=2)
    d.line([(start_x + box_w//2, y_top + box_h + 20), (start_x + box_w//2, y_top + box_h + 5)], fill='#94A3B8', width=2)
    d.polygon([(start_x + box_w//2 - 6, y_top + box_h + 8), (start_x + box_w//2 + 6, y_top + box_h + 8), (start_x + box_w//2, y_top + box_h)], fill='#94A3B8')
    d.text((w//2 - 140, y_top + box_h + 25), "Continuous Engineering Refinement & Feedback Loop", fill='#64748B')
    
    img.save(os.path.join(out_dir, 'fig_6_1_design_thinking.png'))
    print("Saved fig_6_1_design_thinking.png")

    # -------------------------------------------------------------
    # 3. Figure 6.2: End-to-End System Workflow
    # -------------------------------------------------------------
    w, h = 1400, 800
    img = Image.new('RGB', (w, h), color='#F8FAFC')
    d = ImageDraw.Draw(img)
    
    draw_rounded_rect(d, (30, 20, w-30, 80), fill='#0F172A', outline='#1E293B')
    d.text((50, 38), "ReadySphere End-to-End User Operational Workflow", fill='#FFFFFF')
    
    # Steps
    draw_rounded_rect(d, (50, 110, 400, 180), fill='#FFFFFF', outline='#3B82F6', width=2)
    d.text((70, 125), "1. Application Entry (Landing Page: /)", fill='#1D4ED8')
    d.text((70, 150), "Select: Guest Demo Mode OR Authenticate", fill='#64748B')
    
    draw_rounded_rect(d, (500, 110, 880, 180), fill='#FFFFFF', outline='#10B981', width=2)
    d.text((520, 125), "2. Honest Zero Student Dashboard (/student)", fill='#047857')
    d.text((520, 150), "0 XP Baseline, Level 1 Cadet, 5 Hazard Cards", fill='#64748B')
    
    d.line([(400, 145), (500, 145)], fill='#64748B', width=3)
    d.polygon([(490, 140), (490, 150), (500, 145)], fill='#64748B')
    
    # Split to 2 paths
    d.line([(880, 145), (960, 145)], fill='#64748B', width=3)
    d.line([(960, 145), (960, 280)], fill='#64748B', width=3)
    d.line([(960, 210), (1020, 210)], fill='#64748B', width=3)
    d.polygon([(1010, 205), (1010, 215), (1020, 210)], fill='#64748B')
    d.line([(960, 350), (1020, 350)], fill='#64748B', width=3)
    d.polygon([(1010, 345), (1010, 355), (1020, 350)], fill='#64748B')
    
    draw_rounded_rect(d, (1020, 170, w-50, 250), fill='#FFFFFF', outline='#8B5CF6', width=2)
    d.text((1040, 185), "3A. Learning Hub (/student/learn)", fill='#6D28D9')
    d.text((1040, 210), "40 Canonical Lessons, Checklists, Quizzes", fill='#64748B')
    
    draw_rounded_rect(d, (1020, 310, w-50, 390), fill='#FFFFFF', outline='#F59E0B', width=2)
    d.text((1040, 325), "3B. Simulation Hub (/student/simulations)", fill='#B45309')
    d.text((1040, 350), "12 Interactive Hazard Simulation Scenarios", fill='#64748B')
    
    # Simulation execution
    draw_rounded_rect(d, (50, 450, 480, 560), fill='#FFFFFF', outline='#EF4444', width=2)
    d.text((70, 465), "4. 2D Digital Twin Evacuation Drill", fill='#B91C1C')
    d.text((70, 495), "• 8 Autonomous Agents follow Flow Field", fill='#334155')
    d.text((70, 515), "• WASD Keyboard Avatar Steering", fill='#334155')
    d.text((70, 535), "• Active Bypass Trigger upon Stairwell Hazard", fill='#334155')
    
    d.line([(1020, 370), (960, 370)], fill='#64748B', width=2)
    d.line([(960, 370), (960, 505)], fill='#64748B', width=2)
    d.line([(960, 505), (580, 505)], fill='#64748B', width=3)
    d.polygon([(590, 500), (590, 510), (580, 505)], fill='#64748B')
    d.line([(580, 505), (480, 505)], fill='#64748B', width=3)
    
    # Debrief Modal
    draw_rounded_rect(d, (540, 450, 950, 560), fill='#FFFFFF', outline='#06B6D4', width=2)
    d.text((560, 465), "5. Post-Drill Interactive Debrief Modal", fill='#0E7490')
    d.text((560, 495), "• Evaluates Exit Clearance Score (e.g. 85%)", fill='#334155')
    d.text((560, 515), "• Awards Gamified Experience Points (+150 XP)", fill='#334155')
    d.text((560, 535), "• Evaluates Checkpoint Choices & Hazard Avoidance", fill='#334155')
    
    d.line([(480, 505), (540, 505)], fill='#64748B', width=3)
    d.polygon([(530, 500), (530, 510), (540, 505)], fill='#64748B')
    
    # Persistence
    draw_rounded_rect(d, (50, 620, w-50, 750), fill='#FFFFFF', outline='#059669', width=2)
    d.text((70, 635), "6. Resilient Progress Persistence & Profile Updates", fill='#047857')
    d.text((70, 665), "• Guest Mode: Instant serialization to browser sessionStorage ('readysphere_guest_progress_v1') with reload restoration", fill='#334155')
    d.text((70, 690), "• Authenticated Mode: Remote PostgreSQL upsert with graceful fallback catching error 42703 (unmigrated institution_id)", fill='#334155')
    d.text((70, 715), "• Student profile rank upgrades, safety badges unlocked, and teacher analytics dashboards updated in real time", fill='#334155')
    
    d.line([(745, 560), (745, 620)], fill='#64748B', width=3)
    d.polygon([(740, 610), (750, 610), (745, 620)], fill='#64748B')
    
    img.save(os.path.join(out_dir, 'fig_6_2_workflow.png'))
    print("Saved fig_6_2_workflow.png")

    # -------------------------------------------------------------
    # 4. Figure 6.3: Flow-Field & Dijkstra Logic
    # -------------------------------------------------------------
    w, h = 1400, 700
    img = Image.new('RGB', (w, h), color='#F8FAFC')
    d = ImageDraw.Draw(img)
    
    draw_rounded_rect(d, (30, 20, w-30, 80), fill='#0F172A', outline='#1E293B')
    d.text((50, 38), "Indoor Evacuation Flow-Field Navigation & Dijkstra Alternate Route Logic", fill='#FFFFFF')
    
    draw_rounded_rect(d, (50, 110, 450, 220), fill='#FFFFFF', outline='#3B82F6', width=2)
    d.text((70, 125), "1. Discretized Grid Setup", fill='#1D4ED8')
    d.text((70, 155), "• 50x27 cells (20px/cell, 1000x540 canvas)", fill='#334155')
    d.text((70, 180), "• Map static obstacles (benches, walls)", fill='#334155')
    
    draw_rounded_rect(d, (500, 110, 900, 220), fill='#FFFFFF', outline='#6366F1', width=2)
    d.text((520, 125), "2. Multi-Source BFS Transform", fill='#4338CA')
    d.text((520, 155), "• Seed queue with outdoor exit cells (d=0)", fill='#334155')
    d.text((520, 180), "• Expand outward through walkable cells", fill='#334155')
    
    draw_rounded_rect(d, (950, 110, w-50, 220), fill='#FFFFFF', outline='#059669', width=2)
    d.text((970, 125), "3. Gradient Vector Field", fill='#047857')
    d.text((970, 155), "• Vx = (D[i-1,j] - D[i+1,j]) / 2", fill='#334155')
    d.text((970, 180), "• Normalize: V_hat = V / ||V||", fill='#334155')
    
    d.line([(450, 165), (500, 165)], fill='#64748B', width=3)
    d.polygon([(490, 160), (490, 170), (500, 165)], fill='#64748B')
    d.line([(900, 165), (950, 165)], fill='#64748B', width=3)
    d.polygon([(940, 160), (940, 170), (950, 165)], fill='#64748B')
    
    # Lower Section: Agent Physics and Dynamic Bypass
    draw_rounded_rect(d, (50, 270, 680, 480), fill='#FFFFFF', outline='#F59E0B', width=2)
    d.text((70, 285), "4. Continuous Agent Physics Integration", fill='#B45309')
    d.text((70, 320), "• Velocity relaxation smoothing: V(t+dt) = V(t) + (V_des - V)/tau * dt", fill='#334155')
    d.text((70, 350), "• Obstacle collision clamping with smooth tangential slide along benches", fill='#334155')
    d.text((70, 380), "• Soft inter-agent collision repulsion: F_rep = k * (2r - d) * norm(r)", fill='#334155')
    d.text((70, 410), "• Doorway bottleneck deceleration: agent speed scales down in congestion", fill='#334155')
    d.text((70, 440), "• Real-time player avatar steering via keyboard inputs (WASD / Arrow keys)", fill='#334155')
    
    draw_rounded_rect(d, (720, 270, w-50, 480), fill='#FFFFFF', outline='#DC2626', width=2)
    d.text((740, 285), "5. Dynamic Dijkstra Alternate Bypass Routing", fill='#B91C1C')
    d.text((740, 320), "• Primary path via North Stairwell A initially active (Green Egress)", fill='#334155')
    d.text((740, 350), "• Hazard Event: Smoke/Fire sensor breaches critical threshold at Stairwell A", fill='#334155')
    d.text((740, 380), "• Graph Re-weighting: Node Stairwell A weight set to Infinity", fill='#334155')
    d.text((740, 410), "• Dijkstra executes in < 2 ms: Identifies alternate route via Stairwell B", fill='#334155')
    d.text((740, 440), "• UI updates route color to Amber and displays 'ACTIVE BYPASS ✓' banner", fill='#334155')
    
    # Convergence
    draw_rounded_rect(d, (50, 520, w-50, 650), fill='#FFFFFF', outline='#10B981', width=2)
    d.text((70, 535), "6. Safe Egress Arrival and Debrief Scoring", fill='#047857')
    d.text((70, 570), "• Evacuees cross door thresholds and arrive at designated Central Lawn Muster Area slots", fill='#334155')
    d.text((70, 595), "• Engine computes clearance percentage: Clearance % = (Evacuated Agents / Total Occupants) * 100", fill='#334155')
    d.text((70, 620), "• Triggers interactive debrief modal awarding 85% clearance rating, +150 XP, and safety badges", fill='#334155')
    
    img.save(os.path.join(out_dir, 'fig_6_3_flowfield_routing.png'))
    print("Saved fig_6_3_flowfield_routing.png")

    # -------------------------------------------------------------
    # 5. Figure 6.4: Virtual IoT Telemetry Bus Architecture
    # -------------------------------------------------------------
    w, h = 1400, 650
    img = Image.new('RGB', (w, h), color='#F8FAFC')
    d = ImageDraw.Draw(img)
    
    draw_rounded_rect(d, (30, 20, w-30, 80), fill='#0F172A', outline='#1E293B')
    d.text((50, 38), "Virtual Multi-Hazard IoT Campus Telemetry Bus Architecture", fill='#FFFFFF')
    
    # Left: 10 Nodes
    draw_rounded_rect(d, (50, 110, 420, 590), fill='#FFFFFF', outline='#3B82F6', width=2)
    d.text((70, 125), "10 VIRTUAL IOT SENSOR NODES", fill='#1D4ED8')
    nodes = [
        "Node 01: MQ-2 Smoke (Chemistry Lab) [20-500 PPM]",
        "Node 02: DHT22 Temp/Humidity (Chemistry Lab) [15-85 °C]",
        "Node 03: MQ-2 Kitchen Smoke (Dining Hall) [20-500 PPM]",
        "Node 04: ADXL345 Seismic Accel (Eng Block) [0-300 gal]",
        "Node 05: MPU-6050 Structural Tilt (Block A) [0-10°]",
        "Node 06: HC-SR04 Water Level (Basement) [0-200 cm]",
        "Node 07: BMP280 Barometer (Terrace) [920-1020 hPa]",
        "Node 08: Digital Anemometer (Terrace) [0-160 km/h]",
        "Node 09: Magnetic Reed Switch (Stairwell A Door)",
        "Node 10: Photoelectric Flame Detector (Library)"
    ]
    for idx, n in enumerate(nodes):
        d.text((70, 160 + idx * 42), n, fill='#334155')
        
    # Center: State Reducer & Threshold Evaluator
    draw_rounded_rect(d, (470, 110, 930, 590), fill='#FFFFFF', outline='#6366F1', width=2)
    d.text((490, 125), "SHARED TELEMETRY BUS & CONTROLLER", fill='#4338CA')
    d.text((490, 165), "• useCampusSafety State Hook (campus-safety-state.ts)", fill='#1E293B')
    d.text((490, 205), "• Interactive UI Sliders in Unified IoT Campus Hub", fill='#1E293B')
    d.text((490, 245), "• Real-Time Hazard Threshold Evaluator:", fill='#1E293B')
    d.text((510, 280), "- Smoke > 100 PPM -> Warning, > 200 PPM -> Critical", fill='#334155')
    d.text((510, 310), "- Temp > 40 °C -> Warning, > 55 °C -> Critical Evacuate", fill='#334155')
    d.text((510, 340), "- Seismic > 25 gal -> Warning (MMI IV), > 80 gal -> Severe", fill='#334155')
    d.text((510, 370), "- Flood Water > 20 cm -> Warning, > 50 cm -> Inundation", fill='#334155')
    d.text((510, 400), "- Wind Speed > 65 km/h -> Gale, > 100 km/h -> Eyewall", fill='#334155')
    d.text((490, 440), "• Event-Driven Dispatcher propagating state across components", fill='#1E293B')
    d.text((490, 480), "• Labeled clearly as [Simulated Bus] for academic honesty", fill='#059669')
    
    # Right: Consuming UI & Simulation Systems
    draw_rounded_rect(d, (980, 110, w-50, 590), fill='#FFFFFF', outline='#D97706', width=2)
    d.text((1000, 125), "CONSUMING PLATFORM SUBSYSTEMS", fill='#B45309')
    d.text((1000, 165), "1. Emergency Notification Modals", fill='#1E293B')
    d.text((1020, 195), "Contextual warning banners & audio alarms", fill='#64748B')
    
    d.text((1000, 240), "2. Campus SVG Floor Plan Overlay", fill='#1E293B')
    d.text((1020, 270), "Live room hazard color fills & sensor pins", fill='#64748B')
    
    d.text((1000, 315), "3. Dijkstra Graph Re-weighter", fill='#1E293B')
    d.text((1020, 345), "Sets blocked stairwell weight to Infinity", fill='#64748B')
    
    d.text((1000, 390), "4. Student Dashboard Telemetry Gauges", fill='#1E293B')
    d.text((1020, 420), "Renders live PPM, °C, gal, and cm meters", fill='#64748B')
    
    d.text((1000, 465), "5. Debrief Objective Validator", fill='#1E293B')
    d.text((1020, 495), "Verifies student safety response vs telemetry", fill='#64748B')
    
    # Connecting arrows
    d.line([(420, 350), (470, 350)], fill='#64748B', width=3)
    d.polygon([(460, 345), (460, 355), (470, 350)], fill='#64748B')
    d.line([(930, 350), (980, 350)], fill='#64748B', width=3)
    d.polygon([(970, 345), (970, 355), (980, 350)], fill='#64748B')
    
    img.save(os.path.join(out_dir, 'fig_6_4_iot_bus.png'))
    print("Saved fig_6_4_iot_bus.png")

    # -------------------------------------------------------------
    # 6. Figure 6.5: Database Entity-Relationship Diagram (ERD)
    # -------------------------------------------------------------
    w, h = 1400, 750
    img = Image.new('RGB', (w, h), color='#F8FAFC')
    d = ImageDraw.Draw(img)
    
    draw_rounded_rect(d, (30, 20, w-30, 80), fill='#0F172A', outline='#1E293B')
    d.text((50, 38), "ReadySphere Relational Database Schema & Multi-Tenant Architecture", fill='#FFFFFF')
    
    # Table 1: auth.users
    draw_rounded_rect(d, (50, 110, 330, 240), fill='#FFFFFF', outline='#64748B', width=2)
    draw_rounded_rect(d, (50, 110, 330, 145), fill='#334155', outline='#334155')
    d.text((65, 120), "auth.users (Supabase)", fill='#FFFFFF')
    d.text((65, 155), "PK  id: UUID", fill='#0F172A')
    d.text((65, 180), "    email: VARCHAR", fill='#334155')
    d.text((65, 205), "    created_at: TIMESTAMPTZ", fill='#334155')
    
    # Table 2: public.profiles
    draw_rounded_rect(d, (50, 270, 330, 420), fill='#FFFFFF', outline='#3B82F6', width=2)
    draw_rounded_rect(d, (50, 270, 330, 305), fill='#1D4ED8', outline='#1D4ED8')
    d.text((65, 280), "public.profiles", fill='#FFFFFF')
    d.text((65, 315), "PK,FK id: UUID (auth.users)", fill='#0F172A')
    d.text((65, 340), "      full_name: TEXT", fill='#334155')
    d.text((65, 365), "      role: user_role", fill='#334155')
    d.text((65, 390), "      updated_at: TIMESTAMPTZ", fill='#334155')
    
    # Table 3: public.institutions
    draw_rounded_rect(d, (400, 110, 720, 260), fill='#FFFFFF', outline='#059669', width=2)
    draw_rounded_rect(d, (400, 110, 720, 145), fill='#047857', outline='#047857')
    d.text((415, 120), "public.institutions", fill='#FFFFFF')
    d.text((415, 155), "PK  id: UUID", fill='#0F172A')
    d.text((415, 180), "    name: TEXT", fill='#334155')
    d.text((415, 205), "    institution_type: ENUM", fill='#334155')
    d.text((415, 230), "    verification_status: ENUM", fill='#334155')
    
    # Table 4: public.institution_memberships
    draw_rounded_rect(d, (400, 290, 720, 450), fill='#FFFFFF', outline='#059669', width=2)
    draw_rounded_rect(d, (400, 290, 720, 325), fill='#047857', outline='#047857')
    d.text((415, 300), "public.institution_memberships", fill='#FFFFFF')
    d.text((415, 335), "PK  id: UUID", fill='#0F172A')
    d.text((415, 360), "FK  institution_id: UUID", fill='#334155')
    d.text((415, 385), "FK  user_id: UUID", fill='#334155')
    d.text((415, 410), "    role: institution_role", fill='#334155')
    
    # Table 5: public.campuses & buildings
    draw_rounded_rect(d, (400, 480, 720, 680), fill='#FFFFFF', outline='#059669', width=2)
    draw_rounded_rect(d, (400, 480, 720, 515), fill='#047857', outline='#047857')
    d.text((415, 490), "Campus Infrastructure Tables", fill='#FFFFFF')
    d.text((415, 525), "• public.campuses (institution_id)", fill='#334155')
    d.text((415, 555), "• public.campus_buildings (campus_id)", fill='#334155')
    d.text((415, 585), "• public.building_floors (building_id)", fill='#334155')
    d.text((415, 615), "• public.floor_rooms (floor_id)", fill='#334155')
    d.text((415, 645), "• public.evacuation_routes (floor_id)", fill='#334155')
    
    # Table 6: public.student_progress
    draw_rounded_rect(d, (790, 110, 1080, 270), fill='#FFFFFF', outline='#D97706', width=2)
    draw_rounded_rect(d, (790, 110, 1080, 145), fill='#B45309', outline='#B45309')
    d.text((805, 120), "public.student_progress", fill='#FFFFFF')
    d.text((805, 155), "PK  id: UUID", fill='#0F172A')
    d.text((805, 180), "FK  student_id: UUID", fill='#334155')
    d.text((805, 205), "FK  institution_id: UUID (Nullable)", fill='#334155')
    d.text((805, 230), "    module_name: TEXT", fill='#334155')
    
    # Table 7: public.quiz_results
    draw_rounded_rect(d, (790, 300, 1080, 450), fill='#FFFFFF', outline='#D97706', width=2)
    draw_rounded_rect(d, (790, 300, 1080, 335), fill='#B45309', outline='#B45309')
    d.text((805, 310), "public.quiz_results (Immutable)", fill='#FFFFFF')
    d.text((805, 345), "PK  id: UUID", fill='#0F172A')
    d.text((805, 370), "FK  student_id: UUID", fill='#334155')
    d.text((805, 395), "    score: INT, total: INT", fill='#334155')
    d.text((805, 420), "    attempted_at: TIMESTAMPTZ", fill='#334155')
    
    # Table 8: public.simulation_results
    draw_rounded_rect(d, (790, 480, 1080, 630), fill='#FFFFFF', outline='#D97706', width=2)
    draw_rounded_rect(d, (790, 480, 1080, 515), fill='#B45309', outline='#B45309')
    d.text((805, 490), "public.simulation_results", fill='#FFFFFF')
    d.text((805, 525), "PK  id: UUID", fill='#0F172A')
    d.text((805, 550), "FK  student_id: UUID", fill='#334155')
    d.text((805, 575), "    scenario_name: TEXT", fill='#334155')
    d.text((805, 600), "    clearance_score: INT (0-100)", fill='#334155')
    
    # Table 9: Assignments & Events
    draw_rounded_rect(d, (1140, 110, w-40, 320), fill='#FFFFFF', outline='#EF4444', width=2)
    draw_rounded_rect(d, (1140, 110, w-40, 145), fill='#B91C1C', outline='#B91C1C')
    d.text((1155, 120), "public.assignments", fill='#FFFFFF')
    d.text((1155, 155), "PK  id: UUID", fill='#0F172A')
    d.text((1155, 180), "FK  teacher_id: UUID", fill='#334155')
    d.text((1155, 205), "FK  institution_id: UUID", fill='#334155')
    d.text((1155, 230), "    title: TEXT", fill='#334155')
    d.text((1155, 255), "    due_date: DATE", fill='#334155')
    
    draw_rounded_rect(d, (1140, 360, w-40, 570), fill='#FFFFFF', outline='#EF4444', width=2)
    draw_rounded_rect(d, (1140, 360, w-40, 395), fill='#B91C1C', outline='#B91C1C')
    d.text((1155, 370), "public.emergency_events", fill='#FFFFFF')
    d.text((1155, 405), "PK  id: UUID", fill='#0F172A')
    d.text((1155, 430), "FK  created_by: UUID", fill='#334155')
    d.text((1155, 455), "FK  institution_id: UUID", fill='#334155')
    d.text((1155, 480), "    status: TEXT (active/arch)", fill='#334155')
    
    # Connecting Lines
    d.line([(330, 175), (400, 175)], fill='#64748B', width=2)
    d.line([(330, 345), (400, 370)], fill='#64748B', width=2)
    d.line([(330, 345), (790, 190)], fill='#64748B', width=2)
    d.line([(330, 345), (790, 375)], fill='#64748B', width=2)
    d.line([(330, 345), (790, 555)], fill='#64748B', width=2)
    d.line([(720, 175), (790, 190)], fill='#059669', width=2)
    
    img.save(os.path.join(out_dir, 'fig_6_5_database_erd.png'))
    print("Saved fig_6_5_database_erd.png")

if __name__ == '__main__':
    generate_all_diagrams()

