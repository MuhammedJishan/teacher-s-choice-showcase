# Test line wrapping for 7-column vs 6-column Table III in 3.5 inches (5040 dxa)

# In Word, at 6.0 pt font (Times New Roman), average char width is ~3.0 - 3.2 pt (42 - 45 dxa).
# At 6.5 pt font, average char width is ~3.3 - 3.6 pt (47 - 51 dxa).

def check_col(title, width_dxa, text_list, pt_size=6.0):
    char_w = 44 if pt_size == 6.0 else 49
    # available width after 2x20 dxa margins
    avail_w = width_dxa - 40
    chars_per_line = int(avail_w / char_w)
    print(f"\nCol: {title} (w={width_dxa} dxa, ~{chars_per_line} chars/line at {pt_size}pt):")
    for t in text_list:
        lines = (len(t) + chars_per_line - 1) // chars_per_line if len(t) > chars_per_line else 1
        print(f"  '{t}' ({len(t)} chars) -> ~{lines} lines")

# Let's test 7-column:
# Col widths: [460, 740, 760, 760, 740, 790, 790] = 5040
check_col("Node", 460, ["Node", "node-01", "node-10"])
check_col("Sensor Model", 740, ["Sensor Model", "MQ-2 Gas/Smoke", "DHT22 Digital", "ADXL345 Accel", "MPU-6050 Gyro", "HC-SR04 Sonar", "BMP280 Baro", "Anemometer", "Magnetic Reed", "Optical Flame"])
check_col("Location", 760, ["Location", "Chem Lab Fl 2", "Dining Kitchen", "Engg Block 1", "Academic Pillar", "Basement", "Terrace Roof", "Stairwell A", "Library Hall"])
check_col("Parameter", 760, ["Parameter", "Smoke Part.", "Ambient Temp", "Kitchen Smoke", "Peak Accel.", "Deflection", "Flood Depth", "Pressure", "Wind Velocity", "Door State", "Flame Rad."])
check_col("Nominal", 740, ["Nominal", "20–50 PPM", "20–26 °C", "0–5 gal", "0–0.5°", "0–5 cm", "1005–1018 hPa", "5–25 km/h", "Closed", "0%"])
check_col("Warning", 790, ["Warning", "> 100 PPM", "> 40 °C", "> 120 PPM", "> 25 gal", "> 2.0°", "> 20 cm", "< 980 hPa", "> 65 km/h", "Ajar (>5m)", "> 25%"])
check_col("Critical", 790, ["Critical", "> 200 PPM", "> 55 °C", "> 250 PPM", "> 80 gal", "> 5.0°", "> 50 cm", "< 940 hPa", "> 100 km/h", "Blocked", "> 60%"])

