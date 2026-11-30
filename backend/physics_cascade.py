"""
physics_cascade.py - Physics and Engineering Math for 3-Stage Cascade Scrubber & ROI

Implements Problem 3 calculations strictly following formulas in:
- docs/TASK_FATIMA_BACKEND.md (Latest approved backend requirements)
- docs/FATIMA_BACKEND_FAQ_AND_FORMULAS.md
- docs/ARCHITECTURE_AND_API.md

Stages modeled:
1. Cyclone/HEPA particulate filter (99.2% dust removal)
2. Acid-resistant MOF guard bed (MFM-300 / UiO-66) for SO2 breakthrough & bypass valve
   - Mass: 1,250 kg for both materials
   - MFM-300 dynamic working capacity: 0.20 kg SO2/kg MOF (nominal 250 kg SO2, ~3.1 mmol/g)
   - UiO-66 modeled working capacity: 0.16 kg SO2/kg MOF (nominal 200 kg SO2, ~2.5 mmol/g)
   - AI Safety Bypass: triggers if SO2 > 600 ppm OR breakthrough < 6.0 hours.
   - When triggered, flue gas switches to an identical parallel backup guard bed (1,250 kg, 97.5% SO2 removal).
3. Hydrophobic MOF (CALF-20) Extended Langmuir CO2 capture
4. Energy balance: sensible + desorption heat vs MEA amine benchmark + honeycomb fan power
5. Financial ROI: India CCTS carbon credits + Gypsum byproduct vs OPEX & CAPEX payback
"""

import math
import logging
from typing import Dict, Any, Tuple

from models import CascadeSimulateRequest, CascadeSimulateResponse

logger = logging.getLogger(__name__)

# --- Physical & Engineering Constants (Literature-Validated) ---
# VALIDATED: SO2 molar mass = 64.06 g/mol, CO2 molar mass = 44.01 g/mol
MOLAR_MASS_SO2 = 64.06
MOLAR_MASS_CO2 = 44.01
MOLAR_VOLUME_STP = 22.414  # L/mol (or Nm3/kmol at STP)
MOLAR_MASS_GYPSUM = 172.17  # CaSO4·2H2O molar mass (64.06 -> 172.17 = 2.68764x mass stoichiometric ratio)

# VALIDATED: Lin et al., Science 374 (2021) - CALF-20 benchmark
CALF20_DELTA_H_KJ_MOL = 39.0  # |Delta H_ads| = 39 kJ/mol
CALF20_CP_KJ_KG_K = 1.0  # Specific heat capacity
CALF20_DELTA_T_K = 35.0  # Regeneration temp rise: 35C -> 70C

# VALIDATED: Rochelle, Science 325 (2009) - 30% MEA Amine baseline benchmark
MEA_AMINE_ENERGY_KWH_PER_TONNE = 890.0

# --- Confirmed Guard Bed Parameters (TASK_FATIMA_BACKEND.md Latest Requirements) ---
# CONFIRMED: Guard-bed mass = 1,250 kg (both primary and identical parallel backup bed)
GUARD_BED_MASS_KG = 1250.0

# CONFIRMED: MFM-300(Al) dynamic working capacity = 0.20 kg SO2/kg MOF (total nominal 250 kg SO2, ~3.1 mmol/g)
MFM300_SO2_CAPACITY_KG_PER_KG = 0.20

# CONFIRMED ASSUMPTION: UiO-66(Zr) modeled working capacity = 0.16 kg SO2/kg MOF (total nominal 200 kg SO2, ~2.5 mmol/g)
# Explicit modeling assumption as specified by team lead, not universally validated experimental value.
UIO66_SO2_CAPACITY_KG_PER_KG = 0.16

# --- Illustrative SME Plant Assumptions (Documented in Team FAQ) ---
# ASSUMPTION: Sorbent mass ratio = 6,500 kg sorbent per tonne of CO2 captured
# Explicitly specified in FATIMA_BACKEND_FAQ_AND_FORMULAS.md line 42 (Lin et al. 2021 benchmark).
# Maintained as a fixed literature model assumption per instructions.
SORBENT_PER_TONNE_CO2_KG = 6500.0

# ASSUMPTION: Structured honeycomb contactor pressure drop = 10 kPa (10,000 Pa), fan efficiency = 72%
HONEYCOMB_DELTA_P_PA = 10000.0
BLOWER_EFFICIENCY = 0.72

# ASSUMPTION: Annual operating hours = 8,000 hrs/yr (industry standard continuous run)
ANNUAL_OPERATING_HOURS = 8000.0

# ASSUMPTION: SME CAPEX = ₹1,200 Lakhs (₹12 Cr), electricity = ₹7.0/kWh, Gypsum = ₹1,200/tonne
PLANT_CAPEX_LAKHS = 1200.0
ELECTRICITY_PRICE_INR_PER_KWH = 7.0
GYPSUM_PRICE_INR_PER_TONNE = 1200.0
MAINTENANCE_BUFFER_OPEX_LAKHS = 35.0  # Annual non-power OPEX (bed replenishment, maintenance)


def get_guard_mof_properties(guard_mof_id: str) -> Tuple[float, str]:
    """
    Looks up guard MOF SO2 capacity (kg SO2 / kg MOF) and display label.
    - MFM-300: 0.20 kg SO2/kg MOF (nominal 250 kg SO2, ~3.1 mmol/g).
    - UiO-66: 0.16 kg SO2/kg MOF (nominal 200 kg SO2, ~2.5 mmol/g, explicit modeling assumption).
    """
    guard_id = guard_mof_id.lower().strip()
    if "uio" in guard_id:
        capacity_kg_kg = UIO66_SO2_CAPACITY_KG_PER_KG
        display_name = "UiO-66 (Zr)"
    else:
        capacity_kg_kg = MFM300_SO2_CAPACITY_KG_PER_KG
        display_name = "MFM-300 (Al)"
    return capacity_kg_kg, display_name


def calculate_so2_mass_flow(flow_rate_nm3_hr: float, so2_ppm: float) -> float:
    """
    Mass flow rate of SO2 entering Stage 2 (kg/hr).
    Formula: flow_rate_nm3_hr * (so2_ppm / 10^6) * (64.06 / 22.414)
    """
    return flow_rate_nm3_hr * (so2_ppm / 1e6) * (MOLAR_MASS_SO2 / MOLAR_VOLUME_STP)


def calculate_guard_breakthrough_hours(m_so2_kg_hr: float, capacity_kg_per_kg: float) -> float:
    """
    Stage 2 guard bed breakthrough time (hours).
    Formula: (m_guard * q_so2) / max(m_so2, 0.01)
    Where m_guard = 1,250 kg. Total nominal capacity = 250 kg (MFM-300) or 200 kg (UiO-66).
    """
    capacity_total_kg = GUARD_BED_MASS_KG * capacity_kg_per_kg
    return capacity_total_kg / max(m_so2_kg_hr, 0.01)


def calculate_extended_langmuir_loading(
    co2_percent: float,
    moisture_percent: float,
    so2_ppm: float,
    t_ads_k: float = 313.15  # 40°C cooled bed
) -> float:
    """
    Extended Langmuir loading q_CO2 (mmol/g) on CALF-20 contactor.
    Formula (FATIMA_BACKEND_FAQ_AND_FORMULAS.md lines 29-33):
        b_CO2(T) = 2.8 * exp((39000 / 8.314) * (1/T - 1/298.15))
        P_CO2 = (co2_percent / 100) * 1.013
        P_H2O = (moisture_percent / 100) * 1.013 * 0.15 (85% removed by Stage 2)
        P_SO2 = (so2_ppm / 10^6) * 1.013 * (1 - 0.975) (97.5% removed by Stage 2)
        q_CO2 = (4.0 * b_CO2 * P_CO2) / (1 + b_CO2*P_CO2 + b_H2O*P_H2O + b_SO2*P_SO2)
    """
    if co2_percent <= 0.0:
        return 0.0

    # Partial pressures at 1.013 bar
    p_co2 = (co2_percent / 100.0) * 1.013
    p_h2o = (moisture_percent / 100.0) * 1.013 * 0.15
    # Confirmed residual SO2 equation: 2.5% residual whether operating on primary or backup guard bed
    p_so2 = (so2_ppm / 1e6) * 1.013 * (1.0 - 0.975)

    # Van 't Hoff affinity for CO2
    r_gas = 8.314
    delta_h_j_mol = 39000.0
    b_co2 = 2.8 * math.exp((delta_h_j_mol / r_gas) * ((1.0 / t_ads_k) - (1.0 / 298.15)))

    # Competitive affinity parameters
    b_h2o = 0.45  # Low affinity because CALF-20 is hydrophobic
    b_so2 = 8.0   # Strong affinity for residual SO2

    q_max = 4.0  # mmol/g
    numerator = q_max * b_co2 * p_co2
    denominator = 1.0 + (b_co2 * p_co2) + (b_h2o * p_h2o) + (b_so2 * p_so2)

    return numerator / max(denominator, 1e-6)


def calculate_co2_capture_efficiency(q_co2: float) -> float:
    """
    Maps Extended Langmuir loading to capture efficiency clamped between 65% and 95%.
    Formula (FATIMA_BACKEND_FAQ_AND_FORMULAS.md line 35):
        efficiency = min(95.0, max(65.0, 65.0 + (q_co2 / 4.0) * 32.0))
    """
    if q_co2 <= 0.0:
        return 0.0
    raw_eff = 65.0 + (q_co2 / 4.0) * 32.0
    return min(95.0, max(65.0, raw_eff))


def calculate_blower_parasitic_power(flow_rate_nm3_hr: float, co2_captured_tonnes_yr: float) -> float:
    """
    Honeycomb contactor fan/blower parasitic power (kWh/tonne CO2).
    Formula (FATIMA_BACKEND_FAQ_AND_FORMULAS.md lines 48-49):
        P_blower (kW) = ((flow_rate_nm3_hr / 3600) * 10000 Pa) / (0.72 * 1000)
        co2_tonnes_hr = co2_captured_tonnes_yr / 8000
        blower_parasitic_kwh_per_tonne = P_blower / co2_tonnes_hr
    """
    if co2_captured_tonnes_yr <= 0.0:
        return 0.0
    p_blower_kw = ((flow_rate_nm3_hr / 3600.0) * HONEYCOMB_DELTA_P_PA) / (BLOWER_EFFICIENCY * 1000.0)
    co2_tonnes_hr = co2_captured_tonnes_yr / ANNUAL_OPERATING_HOURS
    return p_blower_kw / max(co2_tonnes_hr, 1e-4)


def calculate_mof_thermal_energy() -> float:
    """
    Thermal energy required to regenerate CALF-20 (kWh/tonne CO2).
    Formula (FATIMA_BACKEND_FAQ_AND_FORMULAS.md lines 41-42):
        Q_sensible = m_sorbent * Cp * Delta_T = 6500 * 1.0 * 35 = 227,500 kJ
        Q_latent = (10^6 / 44.01) * |Delta_H_ads| = 22722.1 * 39 = 886,162 kJ
        Total kJ / 3600 = kWh/tonne
    """
    q_sensible_kj = SORBENT_PER_TONNE_CO2_KG * CALF20_CP_KJ_KG_K * CALF20_DELTA_T_K
    mols_co2_per_tonne = 1e6 / MOLAR_MASS_CO2
    q_latent_kj = mols_co2_per_tonne * CALF20_DELTA_H_KJ_MOL
    total_kj = q_sensible_kj + q_latent_kj
    return total_kj / 3600.0


def simulate_cascade(request: CascadeSimulateRequest) -> CascadeSimulateResponse:
    """
    Executes the 5-step cascade scrubber simulation and ROI calculation.
    Returns response conforming to CascadeSimulateResponse, with updated
    economics (no gypsum revenue) and outlet SO₂ monitoring.
    """
    # Validate guard MOF ID (must be supported)
    allowed_guard_mofs = {"mfm_300", "uio_66"}
    if request.guard_mof.lower() not in allowed_guard_mofs:
        raise ValueError(f"Unsupported guard MOF ID: {request.guard_mof}. Supported values: {sorted(allowed_guard_mofs)}")
    # Validate capture MOF ID (must be CALF-20)
    if request.capture_mof.lower() != "calf_20":
        raise ValueError(f"Unsupported capture MOF ID: {request.capture_mof}. Only 'calf_20' is supported.")

    # 1. Stage 1: Cyclone & Soot Removal
    stage1_dust_removal_pct = 99.2

    # 2. Stage 2: Guard Bed Breakthrough & Safety Bypass Trigger
    m_so2_kg_hr = calculate_so2_mass_flow(request.flow_rate_nm3_hr, request.so2_ppm)
    guard_capacity_kg_kg, stage2_guard_mof = get_guard_mof_properties(request.guard_mof)
    stage2_breakthrough_hours = calculate_guard_breakthrough_hours(m_so2_kg_hr, guard_capacity_kg_kg)

    # Bypass trigger rule (unchanged)
    bypass_valve_triggered = (request.so2_ppm > 600.0) or (stage2_breakthrough_hours < 6.0)
    stage2_so2_captured_pct = 97.5

    # 3. Stage 3: Extended Langmuir CO2 Capture
    q_co2 = calculate_extended_langmuir_loading(
        request.co2_percent,
        request.moisture_percent,
        request.so2_ppm,
    )
    efficiency_pct = calculate_co2_capture_efficiency(q_co2)

    # Annual CO2 captured (tonnes/year, 8,000 operating hours)
    co2_tonnes_yr = (
        request.flow_rate_nm3_hr *
        (request.co2_percent / 100.0) *
        (MOLAR_MASS_CO2 / MOLAR_VOLUME_STP) *
        (1.0 / 1000.0) *
        (efficiency_pct / 100.0) *
        ANNUAL_OPERATING_HOURS
    )

    stage3_capture_mof = "CALF-20 (Zn)"

    # 4. Energy Calculations (separate thermal and blower)
    blower_kwh_per_tonne = calculate_blower_parasitic_power(request.flow_rate_nm3_hr, co2_tonnes_yr)
    # Thermal regeneration duty only (CALF-20)
    mof_thermal_kwh = calculate_mof_thermal_energy() if co2_tonnes_yr > 0 else 0.0
    # energy_mof_kwh_per_tonne now represents ONLY thermal duty
    energy_mof_kwh_per_tonne = round(mof_thermal_kwh, 2)
    # Separate blower consumption field already present
    blower_parasitic_kwh_per_tonne = round(blower_kwh_per_tonne, 2)
    energy_mea_amine_kwh_per_tonne = round(MEA_AMINE_ENERGY_KWH_PER_TONNE, 2)

    # 5. Financial ROI (gypsum revenue removed, by‑product revenue forced to 0)
    annual_ccts_revenue_lakhs = (co2_tonnes_yr * request.ccts_price_inr_per_tonne) / 100000.0
    # By‑product revenue is not modelled; set to zero for compatibility
    annual_byproduct_revenue_lakhs = 0.0

    # OPEX: only electricity cost from blower + maintenance buffer (thermal energy excluded, no price provided)
    annual_blower_electricity_kwh = co2_tonnes_yr * blower_parasitic_kwh_per_tonne
    electricity_cost_lakhs = (annual_blower_electricity_kwh * ELECTRICITY_PRICE_INR_PER_KWH) / 100000.0
    annual_opex_lakhs = electricity_cost_lakhs + MAINTENANCE_BUFFER_OPEX_LAKHS

    # Net profit & Payback (by‑product revenue excluded)
    net_profit_lakhs_per_year = round((annual_ccts_revenue_lakhs + annual_byproduct_revenue_lakhs) - annual_opex_lakhs, 1)
    if net_profit_lakhs_per_year > 0:
        payback_years = round(PLANT_CAPEX_LAKHS / net_profit_lakhs_per_year, 1)
    else:
        payback_years = 0.0

    # 6. Outlet SO₂ monitoring (new fields)
    outlet_so2_ppm = request.so2_ppm * (1 - 0.975)
    outlet_so2_alert = outlet_so2_ppm > 10.0

    return CascadeSimulateResponse(
        stage1_dust_removal_pct=round(stage1_dust_removal_pct, 1),
        stage2_guard_mof=stage2_guard_mof,
        stage2_so2_captured_pct=round(stage2_so2_captured_pct, 1),
        stage2_breakthrough_hours=round(stage2_breakthrough_hours, 1),
        bypass_valve_triggered=bool(bypass_valve_triggered),
        stage3_capture_mof=stage3_capture_mof,
        stage3_co2_captured_tonnes_per_year=round(co2_tonnes_yr),
        co2_capture_efficiency_pct=round(efficiency_pct, 1),
        energy_mof_kwh_per_tonne=energy_mof_kwh_per_tonne,
        energy_mea_amine_kwh_per_tonne=energy_mea_amine_kwh_per_tonne,
        blower_parasitic_kwh_per_tonne=blower_parasitic_kwh_per_tonne,
        annual_ccts_revenue_lakhs=round(annual_ccts_revenue_lakhs, 1),
        annual_byproduct_revenue_lakhs=round(annual_byproduct_revenue_lakhs, 1),
        annual_opex_lakhs=round(annual_opex_lakhs, 1),
        net_profit_lakhs_per_year=net_profit_lakhs_per_year,
        payback_years=payback_years,
        # New backward‑compatible fields
        outlet_so2_ppm=round(outlet_so2_ppm, 2),
        outlet_so2_alert=outlet_so2_alert,
    )

    """
    Executes the 5-step cascade scrubber simulation and ROI calculation.
    Returns response conforming to CascadeSimulateResponse, with updated
    economics (no gypsum revenue) and outlet SO₂ monitoring.
    """
    # 1. Stage 1: Cyclone & Soot Removal
    stage1_dust_removal_pct = 99.2

    # 2. Stage 2: Guard Bed Breakthrough & Safety Bypass Trigger
    m_so2_kg_hr = calculate_so2_mass_flow(request.flow_rate_nm3_hr, request.so2_ppm)
    guard_capacity_kg_kg, stage2_guard_mof = get_guard_mof_properties(request.guard_mof)
    stage2_breakthrough_hours = calculate_guard_breakthrough_hours(m_so2_kg_hr, guard_capacity_kg_kg)

    # Bypass trigger rule (unchanged)
    bypass_valve_triggered = (request.so2_ppm > 600.0) or (stage2_breakthrough_hours < 6.0)
    stage2_so2_captured_pct = 97.5

    # 3. Stage 3: Extended Langmuir CO2 Capture
    q_co2 = calculate_extended_langmuir_loading(
        request.co2_percent,
        request.moisture_percent,
        request.so2_ppm,
    )
    efficiency_pct = calculate_co2_capture_efficiency(q_co2)

    # Annual CO2 captured (tonnes/year, 8,000 operating hours)
    co2_tonnes_yr = (
        request.flow_rate_nm3_hr *
        (request.co2_percent / 100.0) *
        (MOLAR_MASS_CO2 / MOLAR_VOLUME_STP) *
        (1.0 / 1000.0) *
        (efficiency_pct / 100.0) *
        ANNUAL_OPERATING_HOURS
    )

    stage3_capture_mof = "CALF-20 (Zn)"

    # 4. Energy Calculations (unchanged)
    blower_kwh_per_tonne = calculate_blower_parasitic_power(request.flow_rate_nm3_hr, co2_tonnes_yr)
    mof_thermal_kwh = calculate_mof_thermal_energy() if co2_tonnes_yr > 0 else 0.0
    # Thermal regeneration energy (kWh/tonne) is kept separate from blower electricity.
    energy_mof_kwh_per_tonne = round(mof_thermal_kwh, 2)
    energy_mea_amine_kwh_per_tonne = MEA_AMINE_ENERGY_KWH_PER_TONNE

    # 5. Financial ROI (gypsum revenue removed, by‑product revenue forced to 0)
    annual_ccts_revenue_lakhs = (co2_tonnes_yr * request.ccts_price_inr_per_tonne) / 100000.0
    # By‑product revenue is not modelled; set to zero for compatibility
    annual_byproduct_revenue_lakhs = 0.0

    # OPEX: Electricity cost + maintenance buffer
    annual_electricity_kwh = co2_tonnes_yr * energy_mof_kwh_per_tonne
    electricity_cost_lakhs = (annual_electricity_kwh * ELECTRICITY_PRICE_INR_PER_KWH) / 100000.0
    annual_opex_lakhs = electricity_cost_lakhs + MAINTENANCE_BUFFER_OPEX_LAKHS

    # Net profit & Payback (by‑product revenue excluded)
    net_profit_lakhs_per_year = round((annual_ccts_revenue_lakhs + annual_byproduct_revenue_lakhs) - annual_opex_lakhs, 1)
    if net_profit_lakhs_per_year > 0:
        payback_years = round(PLANT_CAPEX_LAKHS / net_profit_lakhs_per_year, 1)
    else:
        payback_years = 0.0

    # 6. Outlet SO₂ monitoring (new fields)
    outlet_so2_ppm = request.so2_ppm * (1 - 0.975)
    outlet_so2_alert = outlet_so2_ppm > 10.0

    return CascadeSimulateResponse(
        stage1_dust_removal_pct=round(stage1_dust_removal_pct, 1),
        stage2_guard_mof=stage2_guard_mof,
        stage2_so2_captured_pct=round(stage2_so2_captured_pct, 1),
        stage2_breakthrough_hours=round(stage2_breakthrough_hours, 1),
        bypass_valve_triggered=bool(bypass_valve_triggered),
        stage3_capture_mof=stage3_capture_mof,
        stage3_co2_captured_tonnes_per_year=round(co2_tonnes_yr),
        co2_capture_efficiency_pct=round(efficiency_pct, 1),
        energy_mof_kwh_per_tonne=round(energy_mof_kwh_per_tonne),
        energy_mea_amine_kwh_per_tonne=round(energy_mea_amine_kwh_per_tonne),
        blower_parasitic_kwh_per_tonne=round(blower_kwh_per_tonne),
        annual_ccts_revenue_lakhs=round(annual_ccts_revenue_lakhs, 1),
        annual_byproduct_revenue_lakhs=round(annual_byproduct_revenue_lakhs, 1),
        annual_opex_lakhs=round(annual_opex_lakhs, 1),
        net_profit_lakhs_per_year=net_profit_lakhs_per_year,
        payback_years=payback_years,
        # New backward‑compatible fields
        outlet_so2_ppm=round(outlet_so2_ppm, 2),
        outlet_so2_alert=outlet_so2_alert,
    )

    """
    Executes the 5-step cascade scrubber simulation and ROI calculation.
    Returns response strictly conforming to CascadeSimulateResponse.
    """
    # 1. Stage 1: Fly Ash & Soot Removal
    stage1_dust_removal_pct = 99.2

    # 2. Stage 2: Guard Bed Breakthrough & Safety Bypass Trigger
    m_so2_kg_hr = calculate_so2_mass_flow(request.flow_rate_nm3_hr, request.so2_ppm)
    guard_capacity_kg_kg, stage2_guard_mof = get_guard_mof_properties(request.guard_mof)
    stage2_breakthrough_hours = calculate_guard_breakthrough_hours(m_so2_kg_hr, guard_capacity_kg_kg)

    # Confirmed Bypass Trigger Rule: SO2 > 600 ppm OR breakthrough < 6.0 hours
    # When triggered, flue gas switches to an identical parallel backup guard bed (1,250 kg,
    # 97.5% SO2 removal) while primary bed regenerates. Stage 3 (CALF-20) continues receiving
    # gas with 2.5% residual SO2 without extra degradation penalty.
    bypass_valve_triggered = (request.so2_ppm > 600.0) or (stage2_breakthrough_hours < 6.0)
    stage2_so2_captured_pct = 97.5

    # 3. Stage 3: Extended Langmuir CO2 Capture
    q_co2 = calculate_extended_langmuir_loading(
        request.co2_percent,
        request.moisture_percent,
        request.so2_ppm
    )
    efficiency_pct = calculate_co2_capture_efficiency(q_co2)

    # Annual CO2 captured (tonnes/year, 8,000 operating hours)
    co2_tonnes_yr = (
        request.flow_rate_nm3_hr *
        (request.co2_percent / 100.0) *
        (MOLAR_MASS_CO2 / MOLAR_VOLUME_STP) *
        (1.0 / 1000.0) *
        (efficiency_pct / 100.0) *
        ANNUAL_OPERATING_HOURS
    )

    stage3_capture_mof = "CALF-20 (Zn)"

    # 4. Energy Calculations
    blower_kwh_per_tonne = calculate_blower_parasitic_power(request.flow_rate_nm3_hr, co2_tonnes_yr)
    mof_thermal_kwh = calculate_mof_thermal_energy() if co2_tonnes_yr > 0 else 0.0
    # Thermal regeneration energy (kWh/tonne) is kept separate from blower electricity.
    energy_mof_kwh_per_tonne = round(mof_thermal_kwh, 2)
    energy_mea_amine_kwh_per_tonne = MEA_AMINE_ENERGY_KWH_PER_TONNE

    # 5. Financial ROI (₹ Lakhs/year)
    # CCTS Revenue = (CO2 tonnes/yr * price_per_tonne) / 100,000
    annual_ccts_revenue_lakhs = (co2_tonnes_yr * request.ccts_price_inr_per_tonne) / 100000.0

    # Gypsum revenue: Captured SO2 converted to Gypsum (ratio 172.17 / 64.06 = 2.68764)
    so2_captured_tonnes_yr = (m_so2_kg_hr * (stage2_so2_captured_pct / 100.0) * ANNUAL_OPERATING_HOURS) / 1000.0
    gypsum_tonnes_yr = so2_captured_tonnes_yr * (MOLAR_MASS_GYPSUM / MOLAR_MASS_SO2)
    annual_byproduct_revenue_lakhs = (gypsum_tonnes_yr * GYPSUM_PRICE_INR_PER_TONNE) / 100000.0

    # OPEX: Electricity cost + maintenance buffer
    annual_electricity_kwh = co2_tonnes_yr * energy_mof_kwh_per_tonne
    electricity_cost_lakhs = (annual_electricity_kwh * ELECTRICITY_PRICE_INR_PER_KWH) / 100000.0
    annual_opex_lakhs = electricity_cost_lakhs + MAINTENANCE_BUFFER_OPEX_LAKHS

    # Net profit & Payback
    net_profit_lakhs_per_year = round((annual_ccts_revenue_lakhs + annual_byproduct_revenue_lakhs) - annual_opex_lakhs, 1)

    # If net profit <= 0, project is unprofitable (payback_years = 0.0)
    if net_profit_lakhs_per_year > 0:
        payback_years = round(PLANT_CAPEX_LAKHS / net_profit_lakhs_per_year, 1)
    else:
        payback_years = 0.0

    return CascadeSimulateResponse(
        stage1_dust_removal_pct=round(stage1_dust_removal_pct, 1),
        stage2_guard_mof=stage2_guard_mof,
        stage2_so2_captured_pct=round(stage2_so2_captured_pct, 1),
        stage2_breakthrough_hours=round(stage2_breakthrough_hours, 1),
        bypass_valve_triggered=bool(bypass_valve_triggered),
        stage3_capture_mof=stage3_capture_mof,
        stage3_co2_captured_tonnes_per_year=round(co2_tonnes_yr),
        co2_capture_efficiency_pct=round(efficiency_pct, 1),
        energy_mof_kwh_per_tonne=round(energy_mof_kwh_per_tonne),
        energy_mea_amine_kwh_per_tonne=round(energy_mea_amine_kwh_per_tonne),
        blower_parasitic_kwh_per_tonne=round(blower_kwh_per_tonne),
        annual_ccts_revenue_lakhs=round(annual_ccts_revenue_lakhs, 1),
        annual_byproduct_revenue_lakhs=round(annual_byproduct_revenue_lakhs, 1),
        annual_opex_lakhs=round(annual_opex_lakhs, 1),
        net_profit_lakhs_per_year=net_profit_lakhs_per_year,
        payback_years=payback_years
    )
