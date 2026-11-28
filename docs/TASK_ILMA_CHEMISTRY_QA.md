# Task Guide: Ilma (Member 4) — Chemistry Validation, Dataset & QA Testing

**Your Role in Plain English:**
You make sure our **science is 100% true** and our **app doesn't crash**. You don't need to write heavy code—you will meet our **Chemistry Teacher** with the 4 simple questions below, verify the numbers in our `/data` files, and test the final app before we record the demo video.

---

## 1. Chemistry Teacher Meeting (Easy Plain-English Guide)

Take these **4 questions** to our Chemistry Teacher. (We've included plain-English explanations so you can explain them easily!)

1. **Protecting the $\text{CO}_2$ Sponge from Sulfur Poisoning:**
   - *Plain English:* Factory smoke has $\text{SO}_2$ (acidic gas) and water steam, which permanently ruin our main $\text{CO}_2$ sponge (**CALF-20**). So we put an acid-proof sponge (**MFM-300** or **UiO-66**) *in front* of it to catch the $\text{SO}_2$ and water first.
   - *Ask Teacher:* What exact damage does $\text{SO}_2$ do inside CALF-20's pores if it leaks through? Is **10 ppm $\text{SO}_2$** a good safety limit for our AI to trigger a bypass valve?

2. **Why MOFs Save Massive Electricity (Energy Formula):**
   - *Plain English:* Old liquid chemicals (**MEA Amines**) bond to $\text{CO}_2$ like superglue (*chemisorption*), so you have to **boil water at $120\text{–}150^\circ\text{C}$** to get the $\text{CO}_2$ out. MOFs hold $\text{CO}_2$ gently like a magnet (*physisorption*), so it comes out at just **$60\text{–}80^\circ\text{C}$**.
   - *Ask Teacher:* Please confirm our heat formula and numbers:
     $$Q_{\text{total}} = m_{\text{sorbent}} \cdot C_p \cdot \Delta T + m_{\text{CO}_2} \cdot |\Delta H_{\text{ads}}|$$
     - **CALF-20:** Heat of sticking ($\Delta H_{\text{ads}}$) $\approx -39\text{ kJ/mol CO}_2$, Cleaning Temp $= 60\text{–}80^\circ\text{C}$.
     - **30% MEA Liquid:** $\Delta H_{\text{ads}} \approx -85\text{ kJ/mol CO}_2$, Cleaning Temp $= 120\text{–}150^\circ\text{C}$ (+ energy wasted boiling water).

3. **How Temperature & Moisture Affect Capture (Isotherm Math):**
   - *Plain English:* When smoke gets hotter or wetter, the sponge holds *less* $\text{CO}_2$ because water molecules compete for space.
   - *Ask Teacher:* Is using the **Extended Langmuir** equation a scientifically valid way for our software to model this competition?

4. **"Trash-to-Cash" Byproduct Reactions (Turning Waste into Money):**
   - *Plain English:* Instead of throwing away the trapped $\text{SO}_2$ and $\text{CO}_2$, factories can sell them.
   - *Ask Teacher:* Please confirm the cleanest reaction steps for our slides:
     - Trapped $\text{SO}_2 \rightarrow$ **Gypsum ($\text{CaSO}_4\cdot 2\text{H}_2\text{O}$)** *(used in cement/plaster)* or **Sulfuric Acid ($\text{H}_2\text{SO}_4$)**
     - Trapped $\text{CO}_2 \rightarrow$ **Calcium Carbonate ($\text{CaCO}_3$)** or **Green Methanol ($\text{CH}_3\text{OH}$)**

---

## 2. Verify Our Database Numbers (`/data`)
Help the Team Lead double-check that `data/mofs.json` and `data/plants.json` have realistic numbers for:
- **MOFs:** `CALF-20`, `MFM-300(Al)`, `UiO-66(Zr)`, `MOF-303`, `Zeolite 13X`, `30% MEA Amine`
- **Factories:** Mandideep Sponge Iron (MP), Raipur Cement (CG), Jamshedpur Steel (JH)

---

## 3. App Testing Checklist (Nov 29 — Before Demo Video)
Click through the live website and check these **5 things**:
1. **Mandideep Preset:** Does it show ~90%+ $\text{CO}_2$ capture and much lower energy than MEA?
2. **Sulfur Stress Test:** Slide $\text{SO}_2$ up to `800 ppm` → Does the **AI Bypass Valve** turn **RED**?
3. **Live Weather Check:** Does Bhopal / Raipur show today's real outside temperature?
4. **Furnace Spike Button ($180^\circ\text{C}$):** When clicked, does the alert pop up and does the chart show **25–35% energy saved**?
5. **No Broken Text:** Check that every number has units (`kWh/tonne`, `₹ Lakhs/yr`, `ppm`, `°C`) and nothing says `NaN` or `undefined`.

---

## 4. How to Push Any Doc/Data Updates
```powershell
git clone https://github.com/<TEAM-LEAD-USERNAME>/vayumof-build2036.git
cd vayumof-build2036
git checkout -b ilma-docs-qa
# ... edit only in /docs or /data ...
git add docs/ data/
git commit -m "Add chemistry teacher validation notes"
git push origin ilma-docs-qa
```
