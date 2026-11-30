# Backend Clarifications & Exact Formulas (Answers for Fatima)

Here are clear, architecture-aligned answers to all 8 of your questions so you can code `/backend` without any guesswork.

---

### Q1 & Q8: Who prepares `plants.json` and `mofs.json`?
- **Team Lead + Ilma** own and maintain `/data/plants.json` and `/data/mofs.json`.
- Your `/backend` code should **read** from `../data/plants.json` and `../data/mofs.json` (with a safe fallback dict in memory just in case you run unit tests before pulling `/data`). You do **not** need to edit `/data`.

---

### Q2: Exact Formulas & Parameter Values for `/api/simulate-cascade`

Use these clean, physically grounded equations:

#### 1. MFM-300 Guard Bed Breakthrough Time (`stage2_breakthrough_hours`)
- **Mass flow of $\text{SO}_2$ entering Stage 2 ($\text{kg/hr}$):**
  $$\dot{m}_{\text{SO}_2} = \text{flow\_rate\_nm3\_hr} \times \left(\frac{\text{so2\_ppm}}{10^6}\right) \times \frac{64.06}{22.414}$$
  *(where $64.06\text{ g/mol}$ is $\text{SO}_2$ molar mass and $22.414\text{ L/mol}$ is STP molar volume)*
- **Guard Bed Capacity:** Assume an SME modular guard bed has $m_{\text{guard}} = 1{,}250\text{ kg}$ of MFM-300 (or UiO-66) with $\text{SO}_2$ capacity $q_{\text{SO}_2} = 0.20\text{ kg SO}_2/\text{kg MOF}$ ($\sim 3.1\text{ mmol/g}$), giving total capacity = $250\text{ kg SO}_2$:
  $$\text{stage2\_breakthrough\_hours} = \frac{m_{\text{guard}} \times q_{\text{SO}_2}}{\max(\dot{m}_{\text{SO}_2}, 0.01)}$$
  *(For Mandideep 400 ppm @ 15,000 Nm³/hr, this gives ~14.6 hours, matching the API contract example.)*

#### 2. CALF-20 Extended Langmuir Capture (`co2_capture_efficiency_pct` & `stage3_co2_captured_tonnes_per_year`)
- Partial pressures (at $P_{\text{total}} = 1.013\text{ bar}$):
  - $P_{\text{CO}_2} = (\text{co2\_percent} / 100) \times 1.013$
  - $P_{\text{H}_2\text{O}} = (\text{moisture\_percent} / 100) \times 1.013$ *(reduced by 85% after Stage 2 moisture trap)*
  - $P_{\text{SO}_2,\text{residual}} = (\text{so2\_ppm} / 10^6) \times 1.013 \times (1 - 0.975)$
- Temperature-adjusted affinity (Van 't Hoff). **Important:** Stage 3 operates AFTER the gas is cooled to ~35–40°C by the rotary wheel's cool sector; `flue_temp_c` only adds a small inlet penalty:
  - $T_{\text{ads}} = 308.0 + \max(0,\; (\text{flue\_temp\_c} - 100) \times 0.25)$ (in Kelvin)
  - $b_{\text{CO}_2}(T) = 4.2 \times \exp\left(\frac{39000}{8.314} \left(\frac{1}{T_{\text{ads}}} - \frac{1}{298.15}\right)\right)$
  - $b_{\text{H}_2\text{O}} = 0.45$ *(low because CALF-20 is hydrophobic)*, $b_{\text{SO}_2} = 8.0$
- Extended Langmuir loading ($\text{mmol/g}$), with $q_{\max} = 4.0\text{ mmol/g}$:
  $$q_{\text{CO}_2} = \frac{4.0 \cdot b_{\text{CO}_2}(T) \cdot P_{\text{CO}_2}}{1 + b_{\text{CO}_2}(T) P_{\text{CO}_2} + b_{\text{H}_2\text{O}} P_{\text{H}_2\text{O}} + b_{\text{SO}_2} P_{\text{SO}_2,\text{residual}}}$$
- Map loading to efficiency (clamped between `65%` and `95%`):
  $$\text{efficiency} = \min\left(95.0,\ \max\left(65.0,\ 65.0 + \left(\frac{q_{\text{CO}_2}}{4.0}\right) \times 32.0\right)\right)$$
- Annual $\text{CO}_2$ captured ($8,000\text{ operating hours/yr}$):
  $$\text{CO}_2\text{ (tonnes/yr)} = \text{flow\_rate\_nm3\_hr} \times \frac{\text{co2\_percent}}{100} \times \frac{44.01}{22.414} \times \frac{1}{1000} \times \frac{\text{efficiency}}{100} \times 8000$$

#### 3. Regeneration Energy & MEA Comparison
- **CALF-20 Energy (`energy_mof_kwh_per_tonne`):**
  $$Q_{\text{total}} = m_{\text{sorbent\_per\_tCO2}} \cdot C_p \cdot \Delta T + \frac{10^6}{44.01} \cdot |\Delta H_{\text{ads}}|$$
  With $m_{\text{sorbent\_per\_tCO2}} \approx 6,500\text{ kg}$, $C_p = 1.0\text{ kJ/(kg}\cdot\text{K)}$, $\Delta T = 35\text{ K}$ ($35^\circ\text{C} \rightarrow 70^\circ\text{C}$), $|\Delta H_{\text{ads}}| = 39\text{ kJ/mol}$, divide total $\text{kJ}$ by $3,600$ to get $\text{kWh/tonne}$ ($\approx 310\text{–}390\text{ kWh/tonne}$, add blower power).
- **30% MEA Amine Baseline (`energy_mea_amine_kwh_per_tonne`):**
  Same sensible + reaction heat ($\Delta T = 95\text{ K}$, $|\Delta H| = 85\text{ kJ/mol}$) + water vaporization latent heat $\rightarrow$ $\approx 850\text{–}950\text{ kWh/tonne}$.

#### 4. Honeycomb Blower Parasitic Power (`blower_parasitic_kwh_per_tonne`)
- Structured honeycomb contactor pressure drop $\Delta P = 10,000\text{ Pa}$ ($10\text{ kPa}$), fan efficiency $\eta = 0.72$:
  $$P_{\text{blower}}\text{ (kW)} = \frac{(\text{flow\_rate\_nm3\_hr} / 3600) \times 10000}{0.72 \times 1000}$$
  Divide $P_{\text{blower}}\text{ (kW)}$ by $\text{CO}_2\text{ captured (tonnes/hr)}$ to get `blower_parasitic_kwh_per_tonne` ($\approx 35\text{–}55\text{ kWh/t}$).

---

### Q3: Bypass Valve Behaviour
- Return `"bypass_valve_triggered": true` if `so2_ppm > 600` OR `stage2_breakthrough_hours < 6.0`.
- **Simulate the protection:** Because the bypass valve diverts $\text{SO}_2$ to a backup guard bed, Stage 3 (`CALF-20`) stays protected and maintains its capture efficiency instead of degrading!

---

### Q4 & Q5: Thermal Scheduler — Default City, Thermal Lag & Calculated 25–35% Savings
- **Default City:** `"Bhopal / Mandideep"` (`lat: 23.10`, `lon: 77.51`).
- **1st-Order Thermal Lag Formula:**
  $$T_{\text{bed}}(t+1) = T_{\text{bed}}(t) + \frac{1}{\tau}\left(T_{\text{target}}(t) - T_{\text{bed}}(t)\right), \quad \tau = 2.0\text{ hours}$$
- **Is 25–35% hardcoded? NO — calculate it dynamically!**
  - **Dumb Timer Baseline:** Alternates rigidly (`DESORB_HEAT` on odd hours, `ADSORB_COOL` on even hours) regardless of weather or furnace heat. Cooling power rises when `ambient_temp_c` is hot; heating power is full electric.
  - **AI Predictive Scheduler (Dynamic — NOT hardcoded day/night!):**
    - For each hour, calculate the **energy cost** of cooling (depends on `ambient_temp_c`) and the **energy cost** of heating (depends on `furnace_temp_c` waste-heat offset).
    - Dynamically choose `ADSORB_COOL` or `DESORB_HEAT` to minimize total kWh at each hour.
    - Apply a **2-hour thermal lag ($\tau = 2.0\text{ h}$) switching penalty**: only switch modes when the energy savings outweigh the lag cost (this naturally forms smooth multi-hour blocks without hardcoding).
    - Maintain ~10–14 `ADSORB_COOL` hours over 24h for plant capture throughput.
  - Summing `dumb_kwh` vs. `ai_kwh` across all 24 hours **naturally calculates ~25–35% savings** (`energy_savings_pct`).

---

### Q6: $180^\circ\text{C}$ Furnace Spike Behaviour
- When `simulate_spike == True`:
  - Set `furnace_temp_c = 180.0` at hour `14:00` (and `165.0` at `15:00` as it decays).
  - Set `"spike_alert_triggered": true`.
  - Set `"spike_action_message": "ALERT: 180°C furnace spike detected at 14:00! Feedforward control activated: cooling fans boosted & inlet bypass modulated to prevent premature CO2 desorption."`
  - Keep `bed_temp_c` stabilized near target (e.g., $\le 75^\circ\text{C}$) in the AI schedule!

---

### Q7: Follow Exact JSON Formats?
- **Yes, 100%!** Keep every single field name in `docs/ARCHITECTURE_AND_API.md` identical so the Frontend connects without errors.

---

### Validated vs. Illustrative Assumptions (Label Clearly in Code Comments!)
- **Literature-Validated Values:**
  - CALF-20: $\Delta H_{\text{ads}} \approx -39\text{ kJ/mol}$, regeneration $60\text{–}80^\circ\text{C}$ (Lin et al., *Science* 2021).
  - 30% MEA Amine: $\Delta H_{\text{ads}} \approx -85\text{ kJ/mol}$, regeneration $120\text{–}150^\circ\text{C}$ (Rochelle, *Science* 2009).
  - Live ambient weather: Real hourly data from **Open-Meteo API**.
- **Illustrative Engineering / SME Assumptions (comment `# ASSUMPTION:` in Python):**
  - Modular skid bed masses ($1{,}250\text{ kg}$ guard / $2{,}000\text{ kg}$ capture), honeycomb $\Delta P = 10\text{ kPa}$, thermal lag $\tau = 2.0\text{ h}$, SME CAPEX $\approx ₹1{,}200\text{ Lakhs}$ ($₹12\text{ Cr}$) for payback calculation, electricity rate $₹7/\text{kWh}$ (applied to electrical demand only: blower + ~35% of thermal via heat-pump, since waste heat supplies the low-grade $70^\circ\text{C}$ heat), Gypsum price $₹1{,}200/\text{tonne}$, and simulated hourly furnace temperature curve.
