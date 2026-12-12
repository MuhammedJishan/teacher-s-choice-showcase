# Compare Original vs Proposed Compact Table III
original = [
    ["Node ID", "Sensor Model", "Deployment Location", "Monitored Parameter", "Nominal Range", "Warning Limit", "Critical Alarm"],
    ["node-01", "MQ-2 Gas/Smoke", "Chemistry Lab Fl 2", "Smoke Particulate", "20–50 PPM", "> 100 PPM", "> 200 PPM"],
    ["node-02", "DHT22 Digital", "Chemistry Lab Fl 2", "Ambient Temperature", "20–26 °C", "> 40 °C", "> 55 °C"],
    ["node-03", "MQ-2 Gas/Smoke", "Central Dining Kitchen", "Kitchen Grease Smoke", "20–60 PPM", "> 120 PPM", "> 250 PPM"],
    ["node-04", "ADXL345 Accel", "Engineering Block 1", "Peak Ground Accel.", "0–5 gal", "> 25 gal (MMI IV)", "> 80 gal (MMI VII)"],
    ["node-05", "MPU-6050 Gyro", "Academic Block Pillar", "Structural Deflection", "0–0.5°", "> 2.0°", "> 5.0°"],
    ["node-06", "HC-SR04 Sonar", "Engineering Basement", "Water Flood Depth", "0–5 cm", "> 20 cm", "> 50 cm"],
    ["node-07", "BMP280 Baro", "Campus Terrace Roof", "Atmospheric Pressure", "1005–1018 hPa", "< 980 hPa", "< 940 hPa"],
    ["node-08", "Anemometer", "Campus Terrace Roof", "Surface Wind Velocity", "5–25 km/h", "> 65 km/h", "> 100 km/h"],
    ["node-09", "Magnetic Reed", "Stairwell A Door", "Door Egress State", "Closed (Secure)", "Ajar (> 5 min)", "Blocked / Stuck"],
    ["node-10", "Optical Flame", "Library Reading Hall", "Infrared Flame Rad.", "0% (Normal)", "> 25% Radiation", "> 60% Active Fire"]
]

proposed = [
    ["Node", "Sensor Model", "Location", "Parameter", "Nominal", "Warning", "Critical"],
    ["node-01", "MQ-2 Gas/Smoke", "Chem Lab Fl 2", "Smoke Part.", "20–50 PPM", "> 100 PPM", "> 200 PPM"],
    ["node-02", "DHT22 Digital", "Chem Lab Fl 2", "Ambient Temp", "20–26 °C", "> 40 °C", "> 55 °C"],
    ["node-03", "MQ-2 Gas/Smoke", "Dining Kitchen", "Grease Smoke", "20–60 PPM", "> 120 PPM", "> 250 PPM"],
    ["node-04", "ADXL345 Accel", "Engg Block 1", "Peak Accel.", "0–5 gal", "> 25 gal (IV)", "> 80 gal (VII)"],
    ["node-05", "MPU-6050 Gyro", "Academic Pillar", "Deflection", "0–0.5°", "> 2.0°", "> 5.0°"],
    ["node-06", "HC-SR04 Sonar", "Basement", "Flood Depth", "0–5 cm", "> 20 cm", "> 50 cm"],
    ["node-07", "BMP280 Baro", "Terrace Roof", "Pressure", "1005–1018 hPa", "< 980 hPa", "< 940 hPa"],
    ["node-08", "Anemometer", "Terrace Roof", "Wind Speed", "5–25 km/h", "> 65 km/h", "> 100 km/h"],
    ["node-09", "Magnetic Reed", "Stairwell A", "Door State", "Closed", "Ajar (> 5m)", "Blocked"],
    ["node-10", "Optical Flame", "Library Hall", "Flame Rad.", "0% (Normal)", "> 25%", "> 60% Fire"]
]

print("=== CELL LENGTH COMPARISON ===")
for r in range(len(original)):
    for c in range(len(original[r])):
        orig_val = original[r][c]
        prop_val = proposed[r][c]
        if orig_val != prop_val:
            print(f"R{r}C{c}: '{orig_val}' ({len(orig_val)}) -> '{prop_val}' ({len(prop_val)})")

