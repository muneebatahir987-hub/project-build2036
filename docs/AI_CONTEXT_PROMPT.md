# Universal AI Context Prompt (Paste This Into Any AI Assistant Before Coding!)

> **How to use:** Copy everything inside the box below and paste it as your **first message** to ChatGPT / Gemini / Claude / Antigravity before asking for help with your part. That way, the AI will never break our folder rules, API field names, or architecture!

```text
I am working on a hackathon project called "VayuMOF AI / CarbonSetu AI" for BUILD 2036 (India).

WHAT OUR APP DOES:
We are building a pure-software Digital Twin & AI Optimization Copilot (NO physical hardware) for mid-sized Indian factories (Mandideep Sponge Iron, Raipur Cement, Jamshedpur Steel) to make carbon capture affordable.
It solves 2 core problems:
1. 3-Stage Cascade Scrubber & ROI Copilot (Problem 3):
   - Stage 1: Cyclone/HEPA removes fly ash & soot (99.2%).
   - Stage 2: Acid-resistant MOF guard bed (MFM-300 / UiO-66) traps SO2 & moisture (converting SO2 into sellable Gypsum) + AI Safety Bypass Valve triggers if SO2 > 600 ppm or breakthrough < 6h.
   - Stage 3: Hydrophobic MOF (CALF-20) on a honeycomb monolith captures pure CO2 at low regeneration heat (60-80°C vs 120-150°C for old MEA amines).
   - Calculates energy savings, honeycomb blower power (ΔP = 10 kPa), and net ₹ Lakhs/year profit (India CCTS carbon credits + Gypsum minus OPEX).
2. AI Predictive Thermal Scheduler (Problem 2):
   - Pulls live 24h ambient temperature from Open-Meteo API.
   - Models 1st-order bed thermal lag (τ = 2.0h) + furnace exhaust fluctuations.
   - Replaces "Dumb Fixed Timers" with a dynamic per-hour scoring algorithm that ranks all 24 hours by cooling/heating favorability (using live ambient temp and furnace waste-heat) and groups them into continuous blocks respecting thermal lag (τ = 2.0h), achieving ~25-35% electricity savings.
   - Includes a "Simulate Furnace Spike (180°C)" feedforward safety alert.

STRICT ARCHITECTURE & FOLDER RULES:
- /frontend -> Team Lead (React/Vite or Streamlit dashboard)
- /data -> Team Lead + Ilma (plants.json, mofs.json)
- /backend -> Fatima (Python + FastAPI + httpx + pydantic)
- /docs -> Ilma + Mubashshira (validation, PPT, demo script)
NEVER modify files outside my assigned folder.

EXACT API CONTRACT (http://localhost:8000):
1. GET /api/presets -> returns { "plants": [...], "mofs": [...] }
2. POST /api/simulate-cascade ->
   Request: { plant_id, co2_percent, so2_ppm, moisture_percent, flow_rate_nm3_hr, flue_temp_c, guard_mof, capture_mof, ccts_price_inr_per_tonne }
   Response: { stage1_dust_removal_pct, stage2_guard_mof, stage2_so2_captured_pct, stage2_breakthrough_hours, bypass_valve_triggered, stage3_capture_mof, stage3_co2_captured_tonnes_per_year, co2_capture_efficiency_pct, energy_mof_kwh_per_tonne, energy_mea_amine_kwh_per_tonne, blower_parasitic_kwh_per_tonne, annual_ccts_revenue_lakhs, annual_byproduct_revenue_lakhs, annual_opex_lakhs, net_profit_lakhs_per_year, payback_years }
3. POST /api/schedule-thermal ->
   Request: { lat, lon, city_name, base_furnace_temp_c, simulate_spike }
   Response: { city, dumb_timer_total_kwh, ai_scheduler_total_kwh, energy_savings_pct, spike_alert_triggered, spike_action_message, hourly_data: [{ hour, ambient_temp_c, furnace_temp_c, bed_temp_c, mode, dumb_kwh, ai_kwh }] }

Keep all variable names and JSON keys 100% identical to the API contract above.
```
