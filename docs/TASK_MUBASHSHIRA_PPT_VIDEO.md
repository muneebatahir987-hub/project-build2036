# Task Guide: Mubashshira (Member 1) — Pitch Deck (PPT), Sources & Demo Video

**Your Role in Plain English:**
You are our **Storyteller & Presenter**. You will build the **10-slide Pitch Deck (PPT)** with credible scientific & government sources, and record/edit our **2.5-minute Demo Video** showing the live software working.

---

## 1. Pitch Deck Structure (10 Slides)

> **Diagram Tip:** Paste any `mermaid` diagram from `docs/ARCHITECTURE_AND_API.md` into [mermaid.live](https://mermaid.live) to export clean PNGs for Slides 5, 6, and 7!

1. **Slide 1 — Title:** *VayuMOF AI (CarbonSetu AI)* — Software Digital Twin & AI Thermal Copilot for Indian SME Carbon Capture. (Build 2036 | Bhopal, MP).
2. **Slide 2 — The Problem & Market:** India launched a ₹20,000 Cr CCUS push & Carbon Credit Trading Scheme (CCTS), *but* mid-sized factories (Mandideep, Raipur, Jamshedpur) can't afford ₹100+ Cr 3-tower amine plants.
3. **Slide 3 — Why Existing Solutions Fail (2 Core Gaps):**
   - **Gap 1 (Dirty Exhaust & No ROI Tool):** Wet, $\text{SO}_2$-heavy smoke ruins $\text{CO}_2$ filters; SMEs don't know which MOF survives or makes profit.
   - **Gap 2 (Dumb Timer Energy Waste):** Fixed timers ignore $12^\circ\text{C}\text{–}45^\circ\text{C}$ weather swings & furnace spikes.
4. **Slide 4 — The Science (2025 Nobel Prize Tech):** MOFs trap gas gently (*physisorption*, $60\text{–}80^\circ\text{C}$) vs. Liquid MEA Amines (*chemisorption*, boiling at $120\text{–}150^\circ\text{C}$).
5. **Slide 5 — Solution 1: 3-Stage Cascade Scrubber & AI Bypass:**
   - Insert **3-Stage Cascade Diagram** (`Dust Filter` → `MFM-300/UiO-66 Guard Bed` → `CALF-20 CO₂ Bed` + AI Bypass Valve).
6. **Slide 6 — Solution 2: AI Predictive Thermal Scheduler:**
   - Insert **Thermal Scheduler Diagram** (Open-Meteo Live Weather + Furnace Heat + Bed Lag → 25–35% energy saved).
7. **Slide 7 — System Architecture:**
   - Insert **System Architecture Diagram** (Frontend Dashboard + FastAPI Physics Engine + Open-Meteo + Verified MOF DB).
8. **Slide 8 — Live Prototype Screenshots:**
   - Drop in high-res screenshots of our **3-Stage Cascade + ₹ Profit** and **24h Thermal Scheduler + Spike Alert** (get from Team Lead on Nov 29 evening).
9. **Slide 9 — Economics & "Trash-to-Cash" Impact:**
   - Show ₹ Lakhs/year profit (CCTS Credits + Gypsum from $\text{SO}_2$ + Pure $\text{CO}_2$), energy drop vs. MEA, and payback years.
10. **Slide 10 — Engineering Rigor, Sources & Team:**
    - Mention monolithic honeycomb contactors ($\Delta P < 15\text{ kPa}$), Extended Langmuir competitive math, Chemistry Mentor validation, and list our **References** (below).

---

## 2. Valid & Acceptable Sources (Put on Slide 10 or Slide Footnotes!)

Use these verified scientific, industrial, and Indian policy sources so judges trust every number:

- **Nobel Prize Foundation (2025):** Nobel Prize in Chemistry 2025 awarded to Susumu Kitagawa, Richard Robson, and Omar M. Yaghi for the development of Metal-Organic Frameworks (MOFs).
- **CALF-20 Benchmark:** Lin, J.-B. et al. (2021), *"A scalable metal-organic framework as a durable physisorbent for carbon dioxide capture"*, **Science**, Vol. 374, Issue 6574, pp. 1464–1469 (University of Calgary / BASF / Svante commercial scale-up).
- **Acid-Resistant $\text{SO}_2$ MOFs (MFM-300 / UiO-66):** Savage, M. et al. (2016), *Advanced Materials* (MFM-300(Al) reversible $\text{SO}_2$ capture); & UiO-66 chemical/acid stability literature.
- **CoRE MOF Database:** Chung, Y. G. et al. (2019), *Journal of Chemical & Engineering Data* — Computation-Ready, Experimental Metal-Organic Framework Database.
- **MEA Amine Energy Penalty Baseline:** Rochelle, G. T. (2009), *"Amine Scrubbing for $\text{CO}_2$ Capture"*, **Science**, Vol. 325, pp. 1652–1654.
- **Indian Policy & CCUS Landscape:**
  - **Union Budget 2026–27:** ₹20,000 Crore CCUS Mission allocation.
  - **NITI Aayog (2022):** *"Carbon Capture, Utilisation, and Storage (CCUS) Policy Framework and its Deployment Mechanism in India"*.
  - **Bureau of Energy Efficiency (BEE), Ministry of Power:** India Carbon Credit Trading Scheme (CCTS).
- **Live Weather Data:** **Open-Meteo** Free Open-Source Weather API (`open-meteo.com`).

---

## 3. Demo Video Script (2.5 Minutes Max!)

Record screen (1080p using OBS / Loom / Windows Clipchamp) + clear voiceover:

- **0:00 – 0:30 (The Hook):** *"Over 100,000 MOFs exist, yet mid-sized Indian factories in Mandideep and Raipur still can't capture carbon—because dirty sulfur smoke ruins filters, and dumb fixed timers waste 30% of electricity."*
- **0:30 – 1:15 (Live Demo — 3-Stage Filter & ROI):**
  - Pick **"Mandideep Sponge Iron"** on the live dashboard.
  - Show the 3-Stage Filter (`Dust` → `MFM-300 Guard` → `CALF-20`), energy vs. MEA, and ₹ Lakhs/yr profit.
  - Slide $\text{SO}_2$ up to `800 ppm` to trigger the **Red AI Safety Bypass Valve**.
- **1:15 – 2:05 (Live Demo — Smart Thermal Scheduler):**
  - Show **live Bhopal weather** from Open-Meteo.
  - Point to the 24-hour graph: AI dynamically scores every hour using live weather and furnace waste heat (respecting the 2-hour thermal lag), saving **~30% electricity** vs. the Dumb Timer.
  - Click **"Simulate Furnace Spike (180°C)"** and show the feedforward safety alert.
- **2:05 – 2:30 (Close):** Summarize how VayuMOF AI brings affordable, profitable CCUS to India's industrial corridors.
