# Task Guide: Team Lead (You) — Frontend + Database (`/data`) + GitHub Admin

**Your Role in Plain English:**
You are building **two things**:
1. **The Database (`/data`):** Two simple `.json` files that store our list of filter materials (MOFs) and Indian factories.
2. **The Website Dashboard (`/frontend`):** The screen where judges/factory owners move sliders, see the 3-step chimney filter machine in action, check ₹ Lakhs/year profit, and view the 24-hour energy-saving graph.
*(Plus, you click the green "Merge" button on GitHub.com when Fatima or Ilma pushes code.)*

---

## 1. Your 3 Responsibilities

### A. GitHub Setup (Do This First — 10 Mins)
1. Go to GitHub.com → Create a new repository named `vayumof-build2036`.
2. Go to **Settings → Collaborators → Add people** and invite **Fatima**, **Ilma**, and **Mubashshira**.
3. Open PowerShell in `d:\Build 2036` and push the initial structure:
   ```powershell
   git init
   git add .
   git commit -m "Initial architecture docs and folder structure"
   git branch -M main
   git remote add origin https://github.com/<YOUR-USERNAME>/vayumof-build2036.git
   git push -u origin main
   ```
4. **How Merging Works (Zero Stress):** Whenever Fatima or Ilma pushes their branch, go to GitHub.com in your browser → Click **"Compare & pull request"** → **"Create pull request"** → **"Merge pull request"**. Done!

---

### B. Database / Data Layer (`/data`)
Create two simple JSON files in `d:\Build 2036\data\` (Ilma will double-check the chemistry numbers with the Chemistry Teacher):

1. **`data/mofs.json`** — Stores our filter sponges + old competitors for comparison:
   - `calf_20` (CALF-20: traps $\text{CO}_2$, repels water, releases $\text{CO}_2$ at just $70^\circ\text{C}$)
   - `mfm_300` (MFM-300: acid-proof guard sponge that traps $\text{SO}_2$ & moisture)
   - `uio_66` (UiO-66: backup acid-proof guard sponge for $\text{SO}_2$/$\text{NO}_2$)
   - `mof_303` (MOF-303: water-harvesting reference MOF)
   - `zeolite_13x` (Old solid filter: traps water too tightly, needs $200^\circ\text{C}$+ to clean)
   - `mea_amine` (Old liquid chemical used by big plants: needs $135^\circ\text{C}$ boiling, huge energy waste)

2. **`data/plants.json`** — Stores 3 real Indian factory profiles:
   - **Mandideep Sponge Iron (MP)** (`lat: 23.10, lon: 77.51`, 14% $\text{CO}_2$, 400 ppm $\text{SO}_2$, $115^\circ\text{C}$)
   - **Raipur Cement Plant (CG)** (`lat: 21.25, lon: 81.63`, 18% $\text{CO}_2$, 320 ppm $\text{SO}_2$, $125^\circ\text{C}$)
   - **Jamshedpur Steel Works (JH)** (`lat: 22.80, lon: 86.20`, 22% $\text{CO}_2$, 550 ppm $\text{SO}_2$, $135^\circ\text{C}$)

---

### C. What You Actually Build in Frontend (`/frontend`)
We are **NOT** building a physical machine—you are building a **visual Digital Twin dashboard** of that 3-stage filter machine!

**4 Simple Blocks on Your Screen:**
1. **Top Bar & Factory Input Panel:**
   - Dropdown to pick a factory (Mandideep / Raipur / Jamshedpur).
   - Sliders for: **$\text{CO}_2$ %**, **Sulfur ($\text{SO}_2$) ppm**, **Moisture %**, **Smoke Flow Rate**, and **Smoke Temp (°C)**.
2. **Section 1 — 3-Stage Filter Machine Visual (Problem 3):**
   - Draw 3 connected boxes on screen showing what happens to the smoke:
     - **Box 1:** Dust Filter (Cyclone/HEPA) → *"99.2% Ash Removed"*
     - **Box 2:** Guard Sponge (MFM-300 / UiO-66) → *"Traps $\text{SO}_2$ & Water → Makes Gypsum"*
     - **Box 3:** $\text{CO}_2$ Sponge (CALF-20) → *"Captures Pure $\text{CO}_2$"*
   - Add a **Safety Bypass Valve Badge**: Green (`SAFE`) normally, turns **RED (`BYPASS TRIGGERED`)** if $\text{SO}_2$ gets too high or Stage 2 saturates!
3. **Section 2 — Money & Energy Cards (Problem 3):**
   - 4 big number cards returned by Fatima's backend:
     - **Net Profit:** `₹ ___ Lakhs / year`
     - **Payback Time:** `___ Years`
     - **Energy Saved:** `MOF (___ kWh/t)` vs `Old MEA Amine (___ kWh/t)`
     - **Fan/Blower Power:** `___ kWh/t` (proving our honeycomb filter doesn't choke the chimney)
4. **Section 3 — 24-Hour Smart Thermal Scheduler (Problem 2):**
   - Show the **Live City Temperature** (e.g. Bhopal) from Open-Meteo.
   - A **"Simulate Furnace Spike (180°C)"** button (when clicked, shows a warning banner that the AI adjusted the cooling fan!).
   - A **24-Hour Chart** comparing **Dumb Fixed Timer (kWh)** vs **AI Smart Scheduler (kWh)** + big badge showing **~30% Electricity Saved**.

---

## 2. Your Daily Git Commands
```powershell
git checkout -b lead-frontend-db
# ... edit files ONLY in /frontend and /data ...
git add frontend/ data/
git commit -m "Add mofs.json and cascade dashboard UI"
git push origin lead-frontend-db
```
Then merge your Pull Request on GitHub.com!
