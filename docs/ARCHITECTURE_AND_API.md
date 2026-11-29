# VayuMOF AI / CarbonSetu AI — System Architecture, Flow Diagrams & API Contracts

> **In Plain English:** We are building a **software simulator (Digital Twin)** of a **3-layer chimney filter machine** for mid-sized Indian factories. Instead of building real hardware, our software calculates how the filter works, protects it from sulfur damage, saves electricity using live weather, and shows the factory owner how much **₹ profit** they will make.
>
> **Tip for PPT / Export:** Paste any `mermaid` code block below into [mermaid.live](https://mermaid.live) to download high-resolution **PNG / SVG** images for your slides!

---

## 1. High-Level System Architecture (How the 3 Parts Talk)

- **Frontend (`/frontend` — Team Lead):** The website/dashboard the user sees (sliders, 3-step filter visual, profit cards, 24h graph).
- **Data Layer (`/data` — Team Lead + Ilma):** Two simple `.json` files acting as our database (one for filter materials, one for Indian factories).
- **Backend (`/backend` — Fatima):** The Python math engine that takes the user's factory numbers, runs the physics/profit formulas, fetches live weather from **Open-Meteo**, and sends the answers back to the Frontend.

```mermaid
flowchart LR
    subgraph Frontend["Frontend (/frontend) — Team Lead"]
        UI1["Factory & Chimney Inputs\n(Sliders & Presets)"]
        UI2["3-Layer Filter Visual\n& Profit (₹ Lakhs) Cards"]
        UI3["24h Smart Cooling/Heating\nGraph & Spike Button"]
    end

    subgraph Data["Database Layer (/data) — Team Lead + Ilma"]
        DB1[("mofs.json\n(Filter Sponge Specs)")]
        DB2[("plants.json\n(Mandideep, Raipur, Jamshedpur)")]
    end

    subgraph Backend["Backend (/backend - Python FastAPI) — Fatima"]
        API1["POST /api/simulate-cascade\n(Calculates Filter Life, Energy & Profit)"]
        API2["POST /api/schedule-thermal\n(Smart Weather-Based Energy Saver)"]
        API3["GET /api/presets\n(Loads Factory & Material Lists)"]
    end

    Ext["Open-Meteo Weather API\n(Free Live City Temperature)"]

    UI1 -->|Sends Factory Numbers| API1
    UI1 -->|Sends City & Furnace Temp| API2
    UI1 -->|Asks for Dropdown List| API3
    API3 --> DB1
    API3 --> DB2
    API1 --> DB1
    API2 -->|Fetches 24h Temp| Ext
    API1 -->|Sends Back Profit & Alerts| UI2
    API2 -->|Sends Back 24h Chart Data| UI3
```

---

## 2. Flow Diagram: Problem 3 (The 3-Layer Filter & Safety Valve)

**Think of this like a 3-stage water purifier (like Aquaguard), but for dirty factory smoke:**
1. **Stage 1** removes black dust/soot.
2. **Stage 2** traps acidic Sulfur ($\text{SO}_2$) and steam so they don't ruin Stage 3.
3. **Stage 3** captures pure $\text{CO}_2$ from the now-clean smoke.

```mermaid
flowchart TD
    In["Hot, Dirty Factory Smoke\n(e.g. 14% CO2, 400 ppm SO2, 115°C, Wet)"] --> S1["Stage 1: Dust Filter (Cyclone / HEPA)\nRemoves Black Ash & Soot"]
    S1 --> S2["Stage 2: Sulfur Guard Sponge (MFM-300 / UiO-66)\nTraps Moisture & Acidic SO2"]
    S2 --> Check{"AI Safety Check:\nIs Stage 2 Full? (SO2 > 10 ppm)"}
    Check -- "No (Clean Gas)" --> S3["Stage 3: CO2 Sponge (CALF-20)\nCaptures Pure CO2 (Re-usable at 60-80°C)"]
    Check -- "Yes (Full / Leaking!)" --> Bypass["RED ALERT: AI Bypass Valve Opens\nSwitches Smoke to Backup Guard Bed"]
    S2 --> By1["Sellable Byproduct 1:\nGypsum (for Cement) / Sulfuric Acid"]
    S3 --> By2["Sellable Byproduct 2:\nPure CO2 -> Carbon Credits (CCTS)"]
```

---

## 3. Flow Diagram: Problem 2 (Smart Weather-Based Heating/Cooling)

**Why we need this:** A $\text{CO}_2$ sponge needs to be **COOL ($\sim 35^\circ\text{C}$)** to trap $\text{CO}_2$, and **WARM ($\sim 75^\circ\text{C}$)** to release it. Old machines use a dumb fixed timer ("heat 60s, cool 60s") even in $45^\circ\text{C}$ afternoon heat. Our AI checks **live weather** + **furnace heat** to save 25–35% electricity.

```mermaid
flowchart TD
    W["Open-Meteo Live Weather\n(24h Outside Air Temp)"] --> AI["AI Predictive Scheduler\n(Looks 2-4 Hours Ahead + Bed Lag)"]
    F["Furnace Exhaust Temp\n(90°C - 180°C Shift Spikes)"] --> AI
    Spike{"Sudden Furnace Spike\n> 150°C Detected?"} -- Yes --> FF["Safety Action:\nSpeed Up Cooling Fan / Open Bypass"]
    Spike -- No --> Opt["Smart Timing:\nHeat using Free Furnace Waste Heat\nCool using Free Night Air"]
    AI --> Spike
    Opt --> Out["Result: 24h Schedule Graph\n25-35% Less Electricity vs Dumb Timer"]
```

---

## 4. GitHub Branch & Merge Workflow (Zero-Conflict Rule)

```mermaid
flowchart LR
    M["main branch\n(Always Working Code)"] --> B1["lead-frontend-db\n(Team Lead: /frontend & /data)"]
    M --> B2["fatima-backend\n(Fatima: /backend)"]
    M --> B3["ilma-docs-qa\n(Ilma: /docs & /data)"]
    B1 -->|Merge on GitHub.com| M
    B2 -->|Merge on GitHub.com| M
    B3 -->|Merge on GitHub.com| M
```

---

## 5. Exact API Contracts (How Frontend & Backend Talk)

> **What is an API Contract?** It is just an agreement on the exact field names Frontend sends to Backend, and Backend sends back. That way, Team Lead and Fatima can code separately and everything connects cleanly.

Base URL (on your laptop): `http://localhost:8000`

### A. `GET /api/presets`
Frontend calls this when the page loads to fill the **Factory Dropdown** and **Material Specs**.

**Response (`200 OK`):**
```json
{
  "plants": [
    {
      "id": "mandideep_sponge_iron",
      "name": "Mandideep Sponge Iron Unit (MP)",
      "lat": 23.10,
      "lon": 77.51,
      "co2_percent": 14.0,
      "so2_ppm": 400,
      "moisture_percent": 12.0,
      "flow_rate_nm3_hr": 15000,
      "flue_temp_c": 115
    }
  ],
  "mofs": [
    {
      "id": "calf_20",
      "name": "CALF-20 (Zn-based)",
      "role": "co2_capture",
      "delta_h_kj_mol": -39.0,
      "regen_temp_c": 70
    }
  ]
}
```

---

### B. `POST /api/simulate-cascade`
Frontend sends the user's slider values; Backend returns filter performance, safety valve status, energy comparison, and ₹ profit.

**Request Body:**
```json
{
  "plant_id": "mandideep_sponge_iron",
  "co2_percent": 14.0,
  "so2_ppm": 400,
  "moisture_percent": 12.0,
  "flow_rate_nm3_hr": 15000,
  "flue_temp_c": 115,
  "guard_mof": "mfm_300",
  "capture_mof": "calf_20",
  "ccts_price_inr_per_tonne": 3000
}
```

**Response (`200 OK`):**
```json
{
  "stage1_dust_removal_pct": 99.2,
  "stage2_guard_mof": "MFM-300 (Al)",
  "stage2_so2_captured_pct": 97.5,
  "stage2_breakthrough_hours": 14.2,
  "bypass_valve_triggered": false,
  "stage3_capture_mof": "CALF-20 (Zn)",
  "stage3_co2_captured_tonnes_per_year": 18500,
  "co2_capture_efficiency_pct": 91.4,
  "energy_mof_kwh_per_tonne": 385,
  "energy_mea_amine_kwh_per_tonne": 890,
  "blower_parasitic_kwh_per_tonne": 42,
  "annual_ccts_revenue_lakhs": 555.0,
  "annual_byproduct_revenue_lakhs": 48.5,
  "annual_opex_lakhs": 210.0,
  "net_profit_lakhs_per_year": 393.5,
  "payback_years": 3.2
}
```

---

### C. `POST /api/schedule-thermal`
Frontend sends the city coordinates + whether the user clicked "Simulate Spike"; Backend fetches live Open-Meteo weather and returns 24 hours of data for the graph.

**Request Body:**
```json
{
  "lat": 23.10,
  "lon": 77.51,
  "city_name": "Bhopal / Mandideep",
  "base_furnace_temp_c": 115,
  "simulate_spike": false
}
```

**Response (`200 OK`):**
```json
{
  "city": "Bhopal / Mandideep",
  "dumb_timer_total_kwh": 4200,
  "ai_scheduler_total_kwh": 2910,
  "energy_savings_pct": 30.7,
  "spike_alert_triggered": false,
  "spike_action_message": "Normal operation: shifting heating to peak furnace waste-heat hours.",
  "hourly_data": [
    {
      "hour": "00:00",
      "ambient_temp_c": 15.2,
      "furnace_temp_c": 108.0,
      "bed_temp_c": 34.5,
      "mode": "ADSORB_COOL",
      "dumb_kwh": 175,
      "ai_kwh": 105
    }
  ]
}
```

---

## Energy Accounting and System Boundary

The project compares the capture and regeneration energy requirements of
CALF-20 temperature-swing adsorption (TSA) and conventional 30 wt% MEA
solvent absorption.

### CALF-20 system

- Thermal regeneration duty: approximately 310–340 kWh_th/tCO2.
- Electrical honeycomb blower consumption: approximately 35–55 kWh_e/tCO2.
- Combined reported site-energy consumption: approximately 350–390 kWh/tCO2,
  depending on the selected simulation scenario.
- The combined API field `energy_mof_kwh_per_tonne` already includes
  blower electricity.

The accounting relationship is:

`energy_mof_kwh_per_tonne = Q_regen + blower_parasitic_kwh_per_tonne`

The blower field is an informational breakdown. It must not be added again
to the combined MOF energy field.

### MEA system

- Thermal reboiler duty: approximately 890 kWh_th/tCO2 in the current
  simulation scenario.
- Electrical flue-gas blower and solvent pump consumption: approximately
  40–60 kWh_e/tCO2 additional.
- The API field `energy_mea_amine_kwh_per_tonne` represents thermal
  reboiler duty only. It does not include those electrical auxiliaries.

### Lean-rich heat exchanger

The assumed 82% value represents sensible heat-recovery effectiveness
of the lean-rich heat exchanger (LRHX), transferring heat from hot lean
solvent to incoming rich solvent.

It does not mean that 82% of total MEA regeneration energy is recovered.
Reaction heat and stripping-steam requirements are not fully recovered
by this exchanger.

### CO2 compression boundary

Downstream CO2 compression to pipeline or storage pressure is intentionally
excluded from both technologies. Compression is treated as a separate
downstream process and must not be added to only one capture technology.

Actual compression energy depends on inlet pressure, CO2 purity, moisture,
compressor configuration and delivery pressure.

### Comparison and reporting

Thermal and electrical energy should be reported separately:

- kWh_th/tCO2: thermal regeneration or reboiler duty.
- kWh_e/tCO2: blower, pump and other electrical consumption.

Any combined kWh/tCO2 figure is a site-energy indicator, not an
energy-quality-adjusted comparison. The capture and regeneration boundary,
excluded equipment and auxiliary loads must be disclosed.

The figures in this project are simulation assumptions or projections,
not experimentally demonstrated plant performance.

### Numerical reconciliation note

The example API response reports 385 kWh/tCO2 for combined MOF energy
and 42 kWh_e/tCO2 for blower energy. Their difference is 343 kWh/tCO2,
which is slightly above the separately stated approximate thermal range
of 310–340 kWh_th/tCO2.

These example values and ranges must be reconciled against the backend
calculation before being presented as a single verified scenario.
