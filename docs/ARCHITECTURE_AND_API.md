# VayuMOF AI / CarbonSetu AI — System Architecture, Flow Diagrams & API Contracts

> **In Plain English:** VayuMOF AI is a software-based digital twin concept for evaluating a proposed multi-stage flue-gas treatment and carbon-capture process. It uses literature-informed material properties and explicitly identified engineering assumptions to simulate adsorption, thermal scheduling, energy use and illustrative economics. It is not a deployed or experimentally validated capture plant.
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
    S1 --> Knockout["Condensate Knockout / Demister\nDrain condensed water before adsorption"]
    Knockout --> S2["Stage 2: Candidate SO2 Guard Bed\nMFM-300(Al) / UiO-66(Zr)\nPerformance is provisional"]
    S2 --> Check{"Monitor outlet SO2\nIs concentration above 10 ppm?"}
    Check -- "No: below monitoring threshold" --> S3["Stage 3: CALF-20 CO2 Adsorbent\nCandidate capture material; regeneration target is provisional"]
    Check -- "Yes: above monitoring threshold" --> Alarm["Raise outlet-quality alert\nControl response requires operator / system definition"]
    S2 --> Changeover{"Separate guard-bed changeover criteria:\nInlet SO2 > 600 ppm OR estimated bed life < 6 h?"}
    Changeover -- "Yes" --> Backup["Recommend changeover to backup guard bed"]
    Changeover -- "No" --> Continue["Continue with monitoring"]
    S3 --> By2["Captured CO2\nPotential carbon-credit scenario; not guaranteed revenue"]
```

---

## 3. Flow Diagram: Problem 2 (Smart Weather-Based Heating/Cooling)

**Why we need this:** The model uses provisional adsorption and regeneration temperature targets (approximately 35–40°C and 70–80°C, respectively). It combines weather forecasts, assumed thermal lag and furnace-temperature inputs to demonstrate scheduling logic. Any 25–35% energy saving is a scenario assumption, not a measured or validated result.

```mermaid
flowchart TD
    W["Open-Meteo Live Weather\n(24h Outside Air Temp)"] --> AI["AI Predictive Scheduler\n(Looks 2-4 Hours Ahead + Bed Lag)"]
    F["Furnace Exhaust Temp\n(90°C - 180°C Shift Spikes)"] --> AI
    Spike{"Sudden Furnace Spike\n> 150°C Detected?"} -- Yes --> FF["Model Alert / Recommendation:\nOperator review required; not a certified safety interlock"]
    Spike -- No --> Opt["Smart Timing:\nHeat using Free Furnace Waste Heat\nCool using Free Night Air"]
    AI --> Spike
    Opt --> Out["Result: 24h Schedule Graph\nIllustrative savings estimate; not measured plant performance"]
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

- Thermal regeneration duty: approximately 310–340 kWh_th/tCO2 in the current simplified model; this is an estimate, not a validated plant duty.
- Electrical honeycomb blower consumption: approximately 35–55 kWh_e/tCO2 as a scenario assumption; it requires validation against actual flow, pressure drop and blower efficiency.
- The combined 350–390 kWh/tCO2 figure is an illustrative site-energy sum only. Thermal and electrical energy must be reported separately because they are different energy forms.
- Do not interpret this range as measured CALF-20 performance. The current model omits or simplifies several contributions, including water desorption, purge/vacuum demand, heat losses, gas heating and cycle-dependent working capacity.

Report thermal and electrical energy separately:

- `Q_regen_kwh_th_per_tonne`: thermal regeneration duty (kWh_th/tCO2).
- `blower_parasitic_kwh_e_per_tonne`: electrical blower duty (kWh_e/tCO2).

Do not add these values into a single energy figure without explicitly
stating that it is a site-energy accounting total and preserving the
separate thermal and electrical breakdown. They are different energy
carriers and must not be presented as interchangeable.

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


---

## Scientific Validation Status and Model Limitations

**Status:** This project is a literature-informed software prototype. The numerical outputs are simulations based on a mixture of published reference data, simplified equations and explicitly stated assumptions. No laboratory breakthrough tests, pilot-plant trials or industrial validation have been completed for the proposed integrated process.

### Stage 1 — particulate removal
The 99.2% dust-removal figure is a provisional model input, not a guaranteed cyclone/HEPA system efficiency. Actual performance depends on particle-size distribution, dust loading, filter rating, temperature, pressure drop and maintenance.

### Stage 2 — SO2 and moisture guard
MFM-300(Al) and UiO-66(Zr) are candidate materials. Their performance under the project's dilute, humid, mixed flue-gas conditions has not been established. Any adsorption capacities, removal percentages and breakthrough times in the simulator are assumptions or conditional calculations, not validated working capacities. Water competition and regeneration behaviour require experimental testing.

The plant moisture values imply that cooling the flue gas to approximately 35°C may cause condensation. A knockout vessel, demister and drain are therefore included as a proposed process step. Their design and performance remain to be engineered.

An outlet SO2 concentration above 10 ppm is a monitoring / outlet-quality alert threshold. It is not, by itself, a defined automatic bypass command. The separately specified guard-bed changeover criteria are inlet SO2 above 600 ppm or estimated primary-bed life below 6 hours. These are prototype control assumptions and require process-safety review.

The API currently estimates bed life from an individual request. Without persistent bed-loading state, it cannot represent cumulative adsorption, actual remaining bed life or validated breakthrough prediction.

A MOF guard bed does not automatically produce saleable gypsum or sulfuric acid. Such products require additional process equipment and chemistry. No byproduct revenue should be assumed in the base economic case unless a separate, modelled recovery process is included.

### Stage 3 — CALF-20 CO2 capture
CALF-20 is a candidate CO2 adsorbent. A nominal maximum capacity such as 4.0 mmol/g must not be treated as cyclic working capacity under humid, dilute flue-gas conditions. Actual uptake depends on CO2 partial pressure, temperature, humidity, competing gases, cycle conditions and material stability.

The adsorption enthalpy and regeneration temperature are approximate model inputs, not universal constants or guaranteed operating conditions. Capture efficiency cannot be reliably inferred from equilibrium capacity alone; it also depends on sorbent mass, contact time, gas flow, mass transfer, bed geometry and cycle duration. The current simplified efficiency mapping is illustrative only.

### Energy and comparison boundary
The CALF-20 thermal-duty estimate is based on simplified sensible-heating and adsorption-heat terms. It does not fully account for water desorption, purge or vacuum requirements, heat losses, gas heating, equipment losses or cycle-dependent working capacity. Blower electricity is a separate electrical term.

The MEA value of approximately 890 kWh_th/tCO2 is a thermal reboiler-duty comparison assumption. Electrical auxiliaries are additional. Comparing combined MOF site energy against MEA thermal duty alone is not an equivalent system-boundary comparison.

### Scheduler and economics
The thermal lag, target temperatures, furnace-spike threshold and claimed energy savings are prototype assumptions. Weather forecasts alone do not establish available waste heat or measured plant energy savings. The scheduler is not a certified safety control system.

Carbon-credit prices, annual revenue, operating cost, profit and payback are scenario outputs, not guaranteed financial returns. Gypsum revenue is excluded unless a separate recovery process is modelled. Results depend on assumed capture rate, uptime, energy prices, material replacement, maintenance and carbon-credit eligibility.

### Recommended next validation steps
1. Verify material working capacities and selectivity under representative humid mixed-gas conditions.
2. Measure breakthrough curves and regeneration performance over repeated cycles.
3. Establish a complete thermal and electrical energy balance with explicit system boundaries.
4. Validate particulate and condensate-removal equipment assumptions.
5. Define outlet-SO2 alarm handling and guard-bed changeover logic through process-safety review.
6. Validate the integrated model against pilot or plant data before making performance or financial claims.
