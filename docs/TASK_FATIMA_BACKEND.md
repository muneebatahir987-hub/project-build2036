# Task Guide: Fatima (Member 2) — Backend & Physics/AI Engine

**Your Role in Plain English:**
You own the **`/backend` folder** (Python + FastAPI). Think of yourself as building the **calculator brain** of our project: the Frontend sends you factory numbers (like $\text{CO}_2\%$, $\text{SO}_2\text{ ppm}$, and city location), and your Python code runs the engineering math, fetches live weather, and returns the exact profit, safety alerts, and 24-hour energy schedule.

**Golden Rule:** Only create/edit files inside `d:\Build 2036\backend\` so you never get Git merge conflicts!

---

## 1. Setup Your Environment
```powershell
git clone https://github.com/<TEAM-LEAD-USERNAME>/vayumof-build2036.git
cd vayumof-build2036
git checkout -b fatima-backend
```
Install packages:
```powershell
pip install fastapi uvicorn httpx pydantic
```

---

## 2. What You Need to Build (3 API Endpoints)

Follow the exact JSON field names in `docs/ARCHITECTURE_AND_API.md` so the Frontend connects smoothly.

### Endpoint 1: `GET /api/presets`
- Simply reads `../data/plants.json` and `../data/mofs.json` and returns them as JSON so the Frontend can populate its dropdowns.

### Endpoint 2: `POST /api/simulate-cascade` (Problem 3: 3-Layer Filter & Profit)
Your Python function calculates 5 things in order:

1. **Stage 1 (Dust Filter):** Fixed 99.2% ash/soot removal.
2. **Stage 2 (Sulfur Guard Sponge — MFM-300 or UiO-66):**
   - Calculate how fast $\text{SO}_2$ fills up the guard sponge using `so2_ppm` and `flow_rate_nm3_hr`.
   - Output `stage2_breakthrough_hours` (*how many hours until the guard sponge is 100% full*).
   - **Safety Rule:** If `so2_ppm > 600` or `stage2_breakthrough_hours < 6`, set `bypass_valve_triggered = True` (this protects Stage 3!).
3. **Stage 3 ($\text{CO}_2$ Sponge — CALF-20) using Extended Langmuir:**
   - *What this means in 1 line:* Hotter gas and leftover moisture/$\text{SO}_2$ reduce how much $\text{CO}_2$ the sponge can hold.
   - Formula:
     $$q_{\text{CO}_2} = \frac{q_{\max} \cdot b_{\text{CO}_2}(T) \cdot P_{\text{CO}_2}}{1 + b_{\text{CO}_2}(T) P_{\text{CO}_2} + b_{\text{H}_2\text{O}} P_{\text{H}_2\text{O}} + b_{\text{SO}_2} P_{\text{SO}_2}}$$
4. **Energy Needed to Clean the Sponge ($Q_{\text{total}}$):**
   - *What this means in 1 line:* Total heat = (heat to warm up the sponge) + (heat to un-stick the $\text{CO}_2$).
   - Formula:
     $$Q_{\text{total}} = m_{\text{sorbent}} \cdot C_p \cdot \Delta T + m_{\text{CO}_2} \cdot |\Delta H_{\text{ads}}|$$
   - Compare **CALF-20** ($\Delta T \approx 35^\circ\text{C}$, $|\Delta H| \approx 39\text{ kJ/mol}$) vs. **Old 30% MEA Amine** ($\Delta T \approx 95^\circ\text{C}$, $|\Delta H| \approx 85\text{ kJ/mol}$ + boiling water energy).
   - Add **Blower/Fan Power** (`blower_parasitic_kwh_per_tonne`) assuming a structured honeycomb filter ($\Delta P = 10\text{ kPa}$, so the fan doesn't waste huge electricity).
5. **Profit Math (₹ Lakhs/Year):**
   - `annual_ccts_revenue_lakhs` = $\text{CO}_2\text{ tonnes/yr} \times \text{CCTS price}$
   - `annual_byproduct_revenue_lakhs` = Money from selling trapped $\text{SO}_2$ as Gypsum ($\text{CaSO}_4\cdot 2\text{H}_2\text{O}$)
   - `net_profit_lakhs_per_year` = Total Revenue − (Electricity + Maintenance Cost)

### Endpoint 3: `POST /api/schedule-thermal` (Problem 2: Smart Weather Energy Saver)
1. **Fetch Live 24h Weather from Open-Meteo (No API Key Needed!):**
   ```
   https://api.open-meteo.com/v1/forecast?latitude={lat}&longitude={lon}&hourly=temperature_2m&forecast_days=1
   ```
2. **Simulate 24 Hours (00:00 to 23:00):**
   - Create realistic hourly `furnace_temp_c`. If `simulate_spike == True`, inject a **$180^\circ\text{C}$ spike** at hour `14:00` and set `spike_alert_triggered = True`.
   - **Thermal Lag (Realistic Sponge Heating/Cooling):** Because a heavy MOF bed doesn't heat or cool instantly, update its temperature smoothly each hour:
     $$T_{\text{bed}}(t+1) = T_{\text{bed}}(t) + \frac{1}{\tau}\left(T_{\text{target}} - T_{\text{bed}}(t)\right)$$
   - **Dumb Timer Baseline:** Runs a fixed 60-min heat / 60-min cool loop ignoring weather.
   - **AI Smart Scheduler (Dynamic Per-Hour Cost Scoring):**
     - For each of the 24 hours, compute the exact hourly electrical cost of **cooling** (`E_cool(ambient_temp_c)`) and **heating** (`E_heat(ambient_temp_c, furnace_temp_c)` with furnace waste-heat offset).
     - Compute `cooling_advantage[h] = E_heat[h] - E_cool[h]` and rank all 24 hours dynamically (NOT fixed to night/day — adapts to live Open-Meteo weather & furnace conditions each day).
     - Apply a **thermal-lag switching penalty** ($\tau = 2.0\text{ h}$, avoiding isolated 1-hour flips) while maintaining ~10–14 `ADSORB_COOL` hours over 24h for daily capture throughput.
     - Achieves **25–35% electricity savings** vs. the Dumb Timer naturally from the physics equations.

---

## 3. Enable CORS (Important!)
In `main.py`, add FastAPI `CORSMiddleware` allowing `http://localhost:5173` (or `*`) so the Frontend is allowed to talk to your Backend.

---

## 4. How to Push Your Code
```powershell
git add backend/
git commit -m "Implement cascade simulator and thermal scheduler"
git push origin fatima-backend
```
Once pushed, create a Pull Request on GitHub so it can be merged into `main`.
