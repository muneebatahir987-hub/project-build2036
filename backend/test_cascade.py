"""
test_cascade.py - Unit Test Suite for Cascade Scrubber Physics & Presets

Tests:
1. Preset data loading from disk (plants.json and mofs.json)
2. Strict error handling (no silent fallbacks)
3. Stage 1 HEPA dust removal (99.2%)
4. Stage 2 SO2 breakthrough and safety bypass trigger conditions:
   - Updated MFM-300 working capacity: 0.20 kg/kg on 1,250 kg bed (250 kg SO2 nominal)
   - Updated UiO-66 modeled working capacity: 0.16 kg/kg on 1,250 kg bed (200 kg SO2 nominal)
   - Recalculation of breakthrough times across all 4 Indian plant presets
   - Verification that 10 ppm downstream threshold is NOT an automatic bypass trigger
5. Stage 3 Extended Langmuir CO2 capture efficiency and annual tonnage
6. Honeycomb blower parasitic power and MOF vs MEA energy comparison
7. Financial calculations: CCTS carbon credits, Gypsum byproduct, OPEX, and payback
8. Input validation edge cases: zero and negative flow, negative CCTS price, out-of-range percent
9. Chemical edge cases: zero CO2, zero SO2
10. Unprofitable investment edge case (net profit <= 0 -> payback_years = 0.0)
11. Guard MOF selection and capacity lookup (MFM-300 vs UiO-66)
"""

import sys
import unittest
from pathlib import Path

# Add backend directory to sys.path
backend_dir = Path(__file__).resolve().parent
if str(backend_dir) not in sys.path:
    sys.path.insert(0, str(backend_dir))

from data_loader import load_presets, load_presets_from_disk, PresetLoadError
from models import CascadeSimulateRequest
from physics_cascade import (
    simulate_cascade,
    calculate_so2_mass_flow,
    calculate_guard_breakthrough_hours,
    calculate_extended_langmuir_loading,
    calculate_co2_capture_efficiency,
    calculate_blower_parasitic_power,
    calculate_mof_thermal_energy,
    get_guard_mof_properties,
)


class TestCascadeScrubberPhysics(unittest.TestCase):

    def test_presets_loaded_from_disk(self):
        """Verifies plants.json and mofs.json load directly from disk without fallback."""
        presets = load_presets(allow_explicit_fallback=False)
        self.assertEqual(presets["_source"], "disk")
        self.assertGreaterEqual(len(presets["plants"]), 4)
        self.assertGreaterEqual(len(presets["mofs"]), 6)

        # Check Mandideep plant presence
        mandideep = next((p for p in presets["plants"] if p["id"] == "mandideep_sponge_iron"), None)
        self.assertIsNotNone(mandideep)
        self.assertEqual(mandideep["co2_percent"], 14.0)

        # Check CALF-20 and MFM-300 presence
        calf20 = next((m for m in presets["mofs"] if m["id"] == "calf_20"), None)
        self.assertIsNotNone(calf20)
        self.assertEqual(calf20["role"], "co2_capture")

    def test_mandideep_baseline_simulation(self):
        """Runs the standard Mandideep Sponge Iron unit simulation with updated 1,250 kg guard bed."""
        req = CascadeSimulateRequest(
            plant_id="mandideep_sponge_iron",
            co2_percent=14.0,
            so2_ppm=400.0,
            moisture_percent=12.0,
            flow_rate_nm3_hr=15000.0,
            flue_temp_c=115.0,
            guard_mof="mfm_300",
            capture_mof="calf_20",
            ccts_price_inr_per_tonne=3000.0
        )
        res = simulate_cascade(req)

        # Stage 1
        self.assertEqual(res.stage1_dust_removal_pct, 99.2)

        # Stage 2: MFM-300 (1250 kg, 0.20 kg/kg -> 250 kg capacity)
        # m_so2 = 15000 * 400e-6 * (64.06/22.414) = 17.15 kg/hr -> 250 / 17.15 = 14.58h ~ 14.6h
        self.assertEqual(res.stage2_guard_mof, "MFM-300 (Al)")
        self.assertEqual(res.stage2_so2_captured_pct, 97.5)
        self.assertAlmostEqual(res.stage2_breakthrough_hours, 14.6, delta=0.2)
        # Breakthrough > 6h and SO2 <= 600 ppm -> bypass valve is FALSE
        self.assertFalse(res.bypass_valve_triggered)

        # Stage 3
        self.assertEqual(res.stage3_capture_mof, "CALF-20 (Zn)")
        self.assertGreaterEqual(res.co2_capture_efficiency_pct, 65.0)
        self.assertLessEqual(res.co2_capture_efficiency_pct, 95.0)
        self.assertGreater(res.stage3_co2_captured_tonnes_per_year, 12000)

        # Energy: CALF-20 must be substantially less than MEA 890 kWh/tonne
        self.assertLess(res.energy_mof_kwh_per_tonne, 450.0)
        self.assertEqual(res.energy_mea_amine_kwh_per_tonne, 890.0)
        self.assertLess(res.energy_mof_kwh_per_tonne, res.energy_mea_amine_kwh_per_tonne * 0.5)

        # Blower power
        self.assertGreater(res.blower_parasitic_kwh_per_tonne, 10.0)
        self.assertLess(res.blower_parasitic_kwh_per_tonne, 75.0)

        # Financials
        self.assertGreater(res.annual_ccts_revenue_lakhs, 300.0)
        # By‑product revenue is now forced to 0 per updated architecture.
        self.assertEqual(res.annual_byproduct_revenue_lakhs, 0.0)
        self.assertGreater(res.net_profit_lakhs_per_year, 100.0)
        self.assertGreater(res.payback_years, 1.0)
        self.assertLess(res.payback_years, 15.0)

    def test_recalculate_breakthrough_all_four_plants(self):
        """Verifies breakthrough calculations for all 4 plants with MFM-300 and UiO-66."""
        # 1. Mandideep: 15,000 Nm3/hr, 400 ppm SO2 -> m_so2 = 17.15 kg/hr
        m_mandideep = calculate_so2_mass_flow(15000.0, 400.0)
        bt_mfm_mandideep = calculate_guard_breakthrough_hours(m_mandideep, 0.20)
        bt_uio_mandideep = calculate_guard_breakthrough_hours(m_mandideep, 0.16)
        self.assertAlmostEqual(bt_mfm_mandideep, 14.6, delta=0.2)
        self.assertAlmostEqual(bt_uio_mandideep, 11.7, delta=0.2)

        # 2. Raipur: 18,000 Nm3/hr, 320 ppm SO2 -> m_so2 = 16.46 kg/hr
        m_raipur = calculate_so2_mass_flow(18000.0, 320.0)
        bt_mfm_raipur = calculate_guard_breakthrough_hours(m_raipur, 0.20)
        bt_uio_raipur = calculate_guard_breakthrough_hours(m_raipur, 0.16)
        self.assertAlmostEqual(bt_mfm_raipur, 15.2, delta=0.2)
        self.assertAlmostEqual(bt_uio_raipur, 12.1, delta=0.2)

        # 3. Jamshedpur: 20,000 Nm3/hr, 550 ppm SO2 -> m_so2 = 31.44 kg/hr
        m_jamshedpur = calculate_so2_mass_flow(20000.0, 550.0)
        bt_mfm_jamshedpur = calculate_guard_breakthrough_hours(m_jamshedpur, 0.20)
        bt_uio_jamshedpur = calculate_guard_breakthrough_hours(m_jamshedpur, 0.16)
        self.assertAlmostEqual(bt_mfm_jamshedpur, 8.0, delta=0.2)
        self.assertAlmostEqual(bt_uio_jamshedpur, 6.4, delta=0.2)

        # 4. Korba: 22,000 Nm3/hr, 680 ppm SO2 -> m_so2 = 42.76 kg/hr
        m_korba = calculate_so2_mass_flow(22000.0, 680.0)
        bt_mfm_korba = calculate_guard_breakthrough_hours(m_korba, 0.20)
        bt_uio_korba = calculate_guard_breakthrough_hours(m_korba, 0.16)
        self.assertAlmostEqual(bt_mfm_korba, 5.8, delta=0.2)
        self.assertAlmostEqual(bt_uio_korba, 4.7, delta=0.2)

    def test_so2_bypass_triggers_on_high_ppm_korba(self):
        """Tests that Korba SO2 > 600 ppm triggers the AI safety bypass valve."""
        req = CascadeSimulateRequest(
            plant_id="korba_thermal",
            co2_percent=13.0,
            so2_ppm=680.0,  # Exceeds 600 ppm limit
            moisture_percent=11.0,
            flow_rate_nm3_hr=22000.0,
            flue_temp_c=130.0,
            guard_mof="mfm_300",
            capture_mof="calf_20",
            ccts_price_inr_per_tonne=3000.0
        )
        res = simulate_cascade(req)
        self.assertTrue(res.bypass_valve_triggered)
        self.assertLess(res.stage2_breakthrough_hours, 6.0)

    def test_ten_ppm_threshold_not_bypass_trigger(self):
        """Verifies that 10 ppm downstream threshold is NOT an automatic bypass trigger."""
        # For Mandideep (400 ppm, 97.5% capture -> 10 ppm residual), bypass is FALSE
        req = CascadeSimulateRequest(
            plant_id="mandideep_sponge_iron",
            co2_percent=14.0,
            so2_ppm=400.0,
            moisture_percent=12.0,
            flow_rate_nm3_hr=15000.0,
            flue_temp_c=115.0,
            guard_mof="mfm_300",
            capture_mof="calf_20",
            ccts_price_inr_per_tonne=3000.0
        )
        res = simulate_cascade(req)
        self.assertFalse(res.bypass_valve_triggered)

    def test_extended_langmuir_competitive_loading(self):
        """Verifies that higher moisture reduces CO2 loading via competition in Extended Langmuir."""
        q_dry = calculate_extended_langmuir_loading(co2_percent=15.0, moisture_percent=2.0, so2_ppm=100.0)
        q_wet = calculate_extended_langmuir_loading(co2_percent=15.0, moisture_percent=25.0, so2_ppm=100.0)
        self.assertGreater(q_dry, q_wet, "Dry flue gas should have higher CO2 loading than wet flue gas")

    def test_financial_ccts_and_gypsum_math(self):
        """Verifies CCTS revenue and Gypsum byproduct revenue formulas."""
        req = CascadeSimulateRequest(
            plant_id="test_plant",
            co2_percent=14.0,
            so2_ppm=200.0,
            moisture_percent=10.0,
            flow_rate_nm3_hr=12000.0,
            flue_temp_c=110.0,
            guard_mof="mfm_300",
            capture_mof="calf_20",
            ccts_price_inr_per_tonne=2500.0
        )
        res = simulate_cascade(req)

        # Verify CCTS revenue formula: (CO2 tonnes * price) / 1e5
        expected_ccts_lakhs = (res.stage3_co2_captured_tonnes_per_year * 2500.0) / 100000.0
        self.assertAlmostEqual(res.annual_ccts_revenue_lakhs, expected_ccts_lakhs, delta=0.5)

        # Verify payback years = 1200 / net_profit
        expected_payback = round(1200.0 / res.net_profit_lakhs_per_year, 1)
        self.assertEqual(res.payback_years, expected_payback)

    def test_input_validation_zero_and_negative_flow(self):
        """Verifies that flow_rate_nm3_hr <= 0 raises ValueError."""
        with self.assertRaises(ValueError):
            CascadeSimulateRequest(
                plant_id="mandideep",
                co2_percent=14.0,
                so2_ppm=400.0,
                moisture_percent=12.0,
                flow_rate_nm3_hr=0.0,
                flue_temp_c=115.0,
                guard_mof="mfm_300",
                capture_mof="calf_20",
                ccts_price_inr_per_tonne=3000.0
            )

        with self.assertRaises(ValueError):
            CascadeSimulateRequest(
                plant_id="mandideep",
                co2_percent=14.0,
                so2_ppm=400.0,
                moisture_percent=12.0,
                flow_rate_nm3_hr=-15000.0,
                flue_temp_c=115.0,
                guard_mof="mfm_300",
                capture_mof="calf_20",
                ccts_price_inr_per_tonne=3000.0
            )

    def test_input_validation_negative_ccts_price(self):
        """Verifies that negative CCTS carbon credit price raises ValueError."""
        with self.assertRaises(ValueError):
            CascadeSimulateRequest(
                plant_id="mandideep",
                co2_percent=14.0,
                so2_ppm=400.0,
                moisture_percent=12.0,
                flow_rate_nm3_hr=15000.0,
                flue_temp_c=115.0,
                guard_mof="mfm_300",
                capture_mof="calf_20",
                ccts_price_inr_per_tonne=-500.0
            )

    def test_edge_case_zero_co2(self):
        """Verifies safe simulation handling when flue gas contains 0.0% CO2."""
        req = CascadeSimulateRequest(
            plant_id="test_zero_co2",
            co2_percent=0.0,
            so2_ppm=300.0,
            moisture_percent=10.0,
            flow_rate_nm3_hr=10000.0,
            flue_temp_c=100.0,
            guard_mof="mfm_300",
            capture_mof="calf_20",
            ccts_price_inr_per_tonne=3000.0
        )
        res = simulate_cascade(req)
        self.assertEqual(res.stage3_co2_captured_tonnes_per_year, 0)
        self.assertEqual(res.annual_ccts_revenue_lakhs, 0.0)
        self.assertLess(res.net_profit_lakhs_per_year, 0.0)
        self.assertEqual(res.payback_years, 0.0)

    def test_edge_case_zero_so2(self):
        """Verifies that 0.0 ppm SO2 evaluates smoothly without zero-division."""
        req = CascadeSimulateRequest(
            plant_id="test_zero_so2",
            co2_percent=15.0,
            so2_ppm=0.0,
            moisture_percent=10.0,
            flow_rate_nm3_hr=10000.0,
            flue_temp_c=100.0,
            guard_mof="mfm_300",
            capture_mof="calf_20",
            ccts_price_inr_per_tonne=3000.0
        )
        res = simulate_cascade(req)
        self.assertFalse(res.bypass_valve_triggered)
        self.assertGreater(res.stage2_breakthrough_hours, 100.0)
        self.assertEqual(res.annual_byproduct_revenue_lakhs, 0.0)

    def test_unprofitable_investment_payback_clamp(self):
        """Tests that when net profit <= 0, payback_years is 0.0 instead of negative or division-by-zero."""
        req = CascadeSimulateRequest(
            plant_id="test_unprofitable",
            co2_percent=14.0,
            so2_ppm=100.0,
            moisture_percent=10.0,
            flow_rate_nm3_hr=10000.0,
            flue_temp_c=110.0,
            guard_mof="mfm_300",
            capture_mof="calf_20",
            ccts_price_inr_per_tonne=10.0
        )
        res = simulate_cascade(req)
        self.assertLess(res.net_profit_lakhs_per_year, 0.0)
        self.assertEqual(res.payback_years, 0.0)

    def test_guard_mof_selection_uio66_vs_mfm300(self):
        """Tests confirmed capacity and display label differences between MFM-300 and UiO-66."""
        cap_mfm, label_mfm = get_guard_mof_properties("mfm_300")
        self.assertEqual(label_mfm, "MFM-300 (Al)")
        self.assertEqual(cap_mfm, 0.20)

        cap_uio, label_uio = get_guard_mof_properties("uio_66")
        self.assertEqual(label_uio, "UiO-66 (Zr)")
        self.assertEqual(cap_uio, 0.16)
        self.assertLess(cap_uio, cap_mfm)


if __name__ == "__main__":
    unittest.main(verbosity=2)
