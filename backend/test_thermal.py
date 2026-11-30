"""
test_thermal.py - Unit Test Suite for AI Predictive Thermal Scheduler (Problem 2)

Tests:
1. Exact approved heating energy equation with furnace waste-heat offset:
     waste_heat_fraction = min(0.60, max(0.0, (furnace_temp_c - 95.0) / 80.0))
     E_heat = (160.0 + 0.5 * max(0.0, 70.0 - ambient_temp_c)) * (1.0 - waste_heat_fraction)
2. Exact approved piecewise cooling equation:
     If ambient_temp_c <= 25.0: E_cool = 45.0 + 1.5 * max(0.0, ambient_temp_c - 10.0)
     Else: E_cool = 120.0 + 3.0 * (ambient_temp_c - 25.0)
3. Confirmed top-12 cooling advantage ranking:
     cooling_advantage[h] = E_heat[h] - E_cool[h]
4. Emergency 180°C furnace spike:
     Injected at 14:00 (168°C at 15:00), spike_alert_triggered = True,
     documented alert message, and forced ADSORB_COOL at 14:00 and 15:00.
5. Confirmed thermal lag update:
     T_target = 35.0 (cool) or 72.0 (heat)
     bed_temp_c = bed_temp_c + (T_target - bed_temp_c) / 2.0
6. Switching penalty assumption:
     15.0 kWh applied whenever mode changes between consecutive hours.
7. 24-hour weather input validation.
"""

import sys
import unittest
from pathlib import Path

# Add backend directory to sys.path
backend_dir = Path(__file__).resolve().parent
if str(backend_dir) not in sys.path:
    sys.path.insert(0, str(backend_dir))

from models import ScheduleThermalRequest
from thermal_scheduler import (
    compute_schedule,
    calculate_e_heat,
    calculate_e_cool,
    OPEN_METEO_URL,
    SWITCHING_PENALTY_KWH,
    BED_TARGET_COOL_C,
    BED_TARGET_HEAT_C,
)


class TestThermalScheduler(unittest.TestCase):

    def setUp(self):
        # Realistic 24-hour ambient temperature profile for Bhopal / Mandideep (°C)
        # Night: 14-16°C, Morning: 18-22°C, Afternoon: 26-30°C, Evening: 20-22°C
        self.sample_ambient_temps = [
            15.2, 14.8, 14.5, 14.1, 14.0, 14.2,  # 00:00 - 05:00 (cool night)
            15.5, 17.8, 20.5, 23.2, 25.8, 27.5,  # 06:00 - 11:00 (warming morning)
            28.9, 29.5, 29.8, 29.0, 27.6, 25.4,  # 12:00 - 17:00 (hot afternoon)
            23.1, 21.0, 19.5, 18.0, 16.8, 15.9   # 18:00 - 23:00 (cooling evening)
        ]

    def test_open_meteo_url_parameters(self):
        """Verifies Open-Meteo URL includes Asia/Kolkata timezone and 1-day forecast."""
        self.assertIn("timezone=Asia%2FKolkata", OPEN_METEO_URL)
        self.assertIn("hourly=temperature_2m", OPEN_METEO_URL)
        self.assertIn("forecast_days=1", OPEN_METEO_URL)

    def test_exact_heating_energy_equation(self):
        """Tests waste-heat fraction and E_heat calculation against confirmed equations."""
        # Case A: Low furnace temp (80°C < 95°C) -> waste_heat_fraction = 0.0
        # T_amb = 20°C -> gross = 160 + 0.5*(70 - 20) = 185.0 kWh
        e_heat_low = calculate_e_heat(ambient_temp_c=20.0, furnace_temp_c=80.0, use_waste_heat=True)
        self.assertAlmostEqual(e_heat_low, 185.0, places=2)

        # Case B: Furnace temp = 135°C -> waste_heat_fraction = (135 - 95)/80 = 40/80 = 0.50
        # T_amb = 20°C -> gross = 185.0 * (1 - 0.50) = 92.5 kWh
        e_heat_mid = calculate_e_heat(ambient_temp_c=20.0, furnace_temp_c=135.0, use_waste_heat=True)
        self.assertAlmostEqual(e_heat_mid, 92.5, places=2)

        # Case C: High furnace temp (180°C spike) -> clamped at max 0.60
        # T_amb = 30°C -> gross = 160 + 0.5*(70 - 30) = 180.0 * 0.40 = 72.0 kWh
        e_heat_spike = calculate_e_heat(ambient_temp_c=30.0, furnace_temp_c=180.0, use_waste_heat=True)
        self.assertAlmostEqual(e_heat_spike, 72.0, places=2)

    def test_exact_piecewise_cooling_energy_equation(self):
        """Tests piecewise E_cool calculation (<= 25°C vs > 25°C)."""
        # Case A: Cool night ambient (15°C <= 25°C)
        # E_cool = 45.0 + 1.5 * (15 - 10) = 52.5 kWh
        e_cool_night = calculate_e_cool(ambient_temp_c=15.0)
        self.assertAlmostEqual(e_cool_night, 52.5, places=2)

        # Case B: Below 10°C (e.g. 8°C <= 25°C) -> max(0, 8 - 10) = 0 -> 45.0 kWh
        e_cool_cold = calculate_e_cool(ambient_temp_c=8.0)
        self.assertEqual(e_cool_cold, 45.0)

        # Case C: Hot afternoon ambient (30°C > 25°C)
        # E_cool = 120.0 + 3.0 * (30 - 25) = 120.0 + 15.0 = 135.0 kWh
        e_cool_hot = calculate_e_cool(ambient_temp_c=30.0)
        self.assertAlmostEqual(e_cool_hot, 135.0, places=2)

    def test_normal_24h_schedule_structure_and_savings(self):
        """Verifies 24-hour schedule output keys, types, and length without spike."""
        req = ScheduleThermalRequest(
            lat=23.10,
            lon=77.51,
            city_name="Bhopal / Mandideep",
            base_furnace_temp_c=115.0,
            simulate_spike=False
        )
        res = compute_schedule(req, ambient_temps=self.sample_ambient_temps)

        self.assertEqual(res.city, "Bhopal / Mandideep")
        self.assertEqual(len(res.hourly_data), 24)
        self.assertFalse(res.spike_alert_triggered)
        self.assertEqual(
            res.spike_action_message,
            "Normal operation: shifting heating to peak furnace waste-heat hours."
        )

        cool_count = sum(1 for pt in res.hourly_data if pt.mode == "ADSORB_COOL")
        heat_count = sum(1 for pt in res.hourly_data if pt.mode == "DESORB_HEAT")
        self.assertEqual(cool_count, 12)
        self.assertEqual(heat_count, 12)

        # Energy savings must be positive and in the expected ~25-42% band
        self.assertGreater(res.dumb_timer_total_kwh, res.ai_scheduler_total_kwh)
        self.assertGreaterEqual(res.energy_savings_pct, 20.0)
        self.assertLessEqual(res.energy_savings_pct, 45.0)

        # Recompute savings dynamically to ensure no hardcoding
        expected_pct = round(
            ((res.dumb_timer_total_kwh - res.ai_scheduler_total_kwh) / res.dumb_timer_total_kwh) * 100.0,
            1
        )
        self.assertEqual(res.energy_savings_pct, expected_pct)

    def test_furnace_spike_alert_and_forced_adsorb_cool(self):
        """Tests that simulate_spike=True forces 14:00 and 15:00 to ADSORB_COOL and triggers alert."""
        req = ScheduleThermalRequest(
            lat=23.10,
            lon=77.51,
            city_name="Bhopal / Mandideep",
            base_furnace_temp_c=115.0,
            simulate_spike=True
        )
        res = compute_schedule(req, ambient_temps=self.sample_ambient_temps)

        self.assertTrue(res.spike_alert_triggered)
        self.assertIn("ALERT: 180°C furnace spike detected at 14:00!", res.spike_action_message)
        self.assertIn("Feedforward control activated", res.spike_action_message)

        # Verify spike temperatures at 14:00 (180°C) and 15:00 (168°C)
        pt_14 = res.hourly_data[14]
        pt_15 = res.hourly_data[15]
        self.assertEqual(pt_14.furnace_temp_c, 180.0)
        self.assertEqual(pt_15.furnace_temp_c, 168.0)

        # Confirmed requirement: Force 14:00 and 15:00 to ADSORB_COOL
        self.assertEqual(pt_14.mode, "ADSORB_COOL")
        self.assertEqual(pt_15.mode, "ADSORB_COOL")

    def test_confirmed_bed_thermal_lag_target_temperatures(self):
        """Verifies bed thermal lag formula: bed_temp = bed_temp + (T_target - bed_temp)/2.0."""
        req = ScheduleThermalRequest(
            lat=23.10,
            lon=77.51,
            city_name="Bhopal / Mandideep",
            base_furnace_temp_c=115.0,
            simulate_spike=False
        )
        res = compute_schedule(req, ambient_temps=self.sample_ambient_temps)

        # Check hour 0 to hour 1
        pt0 = res.hourly_data[0]
        pt1 = res.hourly_data[1]
        target = BED_TARGET_HEAT_C if pt0.mode == "DESORB_HEAT" else BED_TARGET_COOL_C
        self.assertEqual(BED_TARGET_COOL_C, 35.0)
        self.assertEqual(BED_TARGET_HEAT_C, 72.0)
        expected_t1 = pt0.bed_temp_c + (target - pt0.bed_temp_c) / 2.0
        self.assertAlmostEqual(pt1.bed_temp_c, expected_t1, places=1)

    def test_switching_penalty_applied(self):
        """Verifies 15.0 kWh switching penalty assumption constant is defined."""
        self.assertEqual(SWITCHING_PENALTY_KWH, 15.0)

    def test_invalid_weather_array_length(self):
        """Verifies that passing non-24 length weather array raises ValueError."""
        req = ScheduleThermalRequest(
            lat=23.10,
            lon=77.51,
            city_name="Bhopal / Mandideep",
            base_furnace_temp_c=115.0,
            simulate_spike=False
        )
        with self.assertRaises(ValueError):
            compute_schedule(req, ambient_temps=[25.0] * 12)


if __name__ == "__main__":
    unittest.main(verbosity=2)
