"""
thermal_scheduler.py - Predictive Thermal Scheduler & 24h Open-Meteo Engine

Implements Problem 2 requirements strictly from:
- docs/TASK_FATIMA_BACKEND.md (Latest confirmed backend requirements)
- docs/FATIMA_BACKEND_FAQ_AND_FORMULAS.md (Q4, Q5, Q6)
- docs/ARCHITECTURE_AND_API.md (POST /api/schedule-thermal)

Core functions:
1. Queries live 24h ambient temperature from Open-Meteo API (Asia/Kolkata timezone).
2. Simulates 24-hour diurnal furnace temperature curve and injects 180°C feedforward spike at 14:00 (168°C at 15:00).
3. Evaluates confirmed heating and cooling energy equations:
     waste_heat_fraction = min(0.60, max(0.0, (furnace_temp_c - 95.0) / 80.0))
     E_heat = (160.0 + 0.5 * max(0.0, 70.0 - ambient_temp_c)) * (1.0 - waste_heat_fraction)
     If ambient_temp_c <= 25.0:
         E_cool = 45.0 + 1.5 * max(0.0, ambient_temp_c - 10.0)
     Else:
         E_cool = 120.0 + 3.0 * (ambient_temp_c - 25.0)
4. Ranks hours by cooling_advantage[h] = E_heat[h] - E_cool[h] descending.
   Top 12 hours selected as ADSORB_COOL; remaining 12 as DESORB_HEAT.
   When simulate_spike == True, forces 14:00 and 15:00 to ADSORB_COOL.
5. Models 1st-order bed thermal lag:
     T_target = 35.0 (ADSORB_COOL) or 72.0 (DESORB_HEAT)
     bed_temp_c = bed_temp_c + (T_target - bed_temp_c) / 2.0
6. Applies 15.0 kWh switching penalty whenever mode changes between consecutive hours (labeled assumption).
7. Calculates dynamic energy savings percentage vs Fixed 60-min Dumb Timer baseline.
"""

import math
import logging
from typing import Dict, Any, List, Optional, Tuple
import json

from models import ScheduleThermalRequest, ScheduleThermalResponse, HourlyDataPoint

logger = logging.getLogger(__name__)

# Constants from literature & team instructions
THERMAL_LAG_TAU_HOURS = 2.0  # Bed thermal time constant tau = 2.0h
BED_TARGET_COOL_C = 35.0     # Adsorption target temperature (confirmed)
BED_TARGET_HEAT_C = 72.0     # Desorption regeneration target temperature (confirmed)

# Confirmed Assumption: 15.0 kWh penalty whenever mode changes between consecutive hours
SWITCHING_PENALTY_KWH = 15.0

# Open-Meteo forecast endpoint with Asia/Kolkata local timezone
OPEN_METEO_URL = (
    "https://api.open-meteo.com/v1/forecast"
    "?latitude={lat}&longitude={lon}&hourly=temperature_2m&forecast_days=1&timezone=Asia%2FKolkata"
)


def fetch_open_meteo_weather(lat: float, lon: float, timeout_seconds: float = 10.0) -> List[float]:
    """
    Fetches 24-hour live ambient temperatures from Open-Meteo.
    Raises RuntimeError on connection failure or non-200 status (no silent fallback).
    """
    url = OPEN_METEO_URL.format(lat=lat, lon=lon)
    try:
        try:
            import httpx
            with httpx.Client(timeout=timeout_seconds) as client:
                resp = client.get(url)
                if resp.status_code != 200:
                    raise RuntimeError(f"Open-Meteo returned status {resp.status_code}: {resp.text}")
                data = resp.json()
        except ImportError:
            # Fallback to standard library urllib
            import urllib.request
            req = urllib.request.Request(url, headers={"User-Agent": "VayuMOF-AI-BUILD2036"})
            with urllib.request.urlopen(req, timeout=timeout_seconds) as resp:
                if resp.status != 200:
                    raise RuntimeError(f"Open-Meteo returned HTTP status {resp.status}")
                data = json.loads(resp.read().decode("utf-8"))

        temps = data.get("hourly", {}).get("temperature_2m", [])
        if len(temps) < 24:
            raise RuntimeError(f"Open-Meteo returned fewer than 24 hours of data ({len(temps)} points)")
        return [float(t) for t in temps[:24]]

    except Exception as err:
        logger.error("Failed to fetch live weather from Open-Meteo (%s): %s", url, err)
        raise RuntimeError(f"Open-Meteo weather fetch failed: {err}") from err


def calculate_e_heat(ambient_temp_c: float, furnace_temp_c: float, use_waste_heat: bool = True) -> float:
    """
    Confirmed Heating Energy Equation:
    waste_heat_fraction = min(0.60, max(0.0, (furnace_temp_c - 95.0) / 80.0))
    E_heat = (160.0 + 0.5 * max(0.0, 70.0 - ambient_temp_c)) * (1.0 - waste_heat_fraction)
    """
    if use_waste_heat:
        waste_heat_fraction = min(0.60, max(0.0, (furnace_temp_c - 95.0) / 80.0))
    else:
        waste_heat_fraction = 0.0

    gross_heat = 160.0 + 0.5 * max(0.0, 70.0 - ambient_temp_c)
    return gross_heat * (1.0 - waste_heat_fraction)


def calculate_e_cool(ambient_temp_c: float) -> float:
    """
    Confirmed Cooling Energy Equation:
    If ambient_temp_c <= 25.0:
        E_cool = 45.0 + 1.5 * max(0.0, ambient_temp_c - 10.0)
    Otherwise:
        E_cool = 120.0 + 3.0 * (ambient_temp_c - 25.0)
    """
    if ambient_temp_c <= 25.0:
        return 45.0 + 1.5 * max(0.0, ambient_temp_c - 10.0)
    else:
        return 120.0 + 3.0 * (ambient_temp_c - 25.0)


def compute_schedule(
    request: ScheduleThermalRequest,
    ambient_temps: Optional[List[float]] = None
) -> ScheduleThermalResponse:
    """
    Computes 24-hour schedule comparing Dumb Timer vs AI Scheduler using exact confirmed equations.
    If ambient_temps is None, queries live Open-Meteo API.
    """
    # 1. Obtain 24-hour ambient temperatures (Open-Meteo temperature_2m)
    if ambient_temps is None:
        ambient_temps = fetch_open_meteo_weather(request.lat, request.lon)
    elif len(ambient_temps) != 24:
        raise ValueError(f"ambient_temps must contain exactly 24 hourly values, got {len(ambient_temps)}")

    # 2. Simulate 24-hour furnace temperature curve
    # Normal diurnal profile: production shifts oscillate +/- 12°C around base_furnace_temp_c
    furnace_temps: List[float] = []
    for t in range(24):
        diurnal_offset = 12.0 * math.sin(2.0 * math.pi * (t - 6) / 24.0)
        furnace_temps.append(round(request.base_furnace_temp_c + diurnal_offset, 1))

    # Inject 180°C furnace spike at 14:00 (decaying to 168°C at 15:00) if requested
    spike_alert_triggered = False
    if request.simulate_spike:
        furnace_temps[14] = 180.0
        furnace_temps[15] = 168.0
        spike_alert_triggered = True
        spike_action_message = (
            "ALERT: 180°C furnace spike detected at 14:00! Feedforward control activated: "
            "cooling fans boosted & inlet bypass modulated to prevent premature CO2 desorption."
        )
    else:
        spike_action_message = "Normal operation: shifting heating to peak furnace waste-heat hours."

    # 3. Confirmed Scheduling Logic:
    # - Calculate cooling_advantage[h] = E_heat[h] - E_cool[h] for all 24 hours.
    # - Rank hours by cooling advantage, descending.
    # - Select top 12 hours as ADSORB_COOL; assign remaining 12 hours as DESORB_HEAT.
    # - When simulate_spike == True, force 14:00 and 15:00 to ADSORB_COOL.
    cooling_advantage: List[Tuple[float, int]] = []
    for h in range(24):
        e_heat_h = calculate_e_heat(ambient_temps[h], furnace_temps[h], use_waste_heat=True)
        e_cool_h = calculate_e_cool(ambient_temps[h])
        adv = e_heat_h - e_cool_h
        cooling_advantage.append((adv, h))

    # Rank descending by cooling advantage
    sorted_by_advantage = sorted(cooling_advantage, key=lambda x: x[0], reverse=True)
    cool_hours_set = set(h for _, h in sorted_by_advantage[:12])

    # When simulate_spike == True, force 14:00 and 15:00 to ADSORB_COOL
    if request.simulate_spike:
        forced_spike_hours = [14, 15]
        for spk in forced_spike_hours:
            if spk not in cool_hours_set:
                cool_hours_set.add(spk)
                # Swap out the non-spike cool hour with lowest cooling advantage to maintain 12/12 balance
                candidates = [h for _, h in sorted_by_advantage[:12] if h not in forced_spike_hours and h in cool_hours_set]
                if candidates:
                    least_cool = candidates[-1]
                    cool_hours_set.remove(least_cool)

    # 4. Hourly Simulation: Energy, Switching Penalty & Bed Thermal Lag
    hourly_data: List[HourlyDataPoint] = []
    bed_temp_c = BED_TARGET_COOL_C  # Initial state at start of day

    dumb_timer_total_kwh = 0.0
    ai_scheduler_total_kwh = 0.0

    prev_ai_mode: Optional[str] = None
    prev_dumb_mode: Optional[str] = None

    for h in range(24):
        hour_str = f"{h:02d}:00"
        t_amb = ambient_temps[h]
        t_furnace = furnace_temps[h]

        # --- A. Dumb Timer Baseline ---
        # Fixed 60-min loop: Even hours ADSORB_COOL, Odd hours DESORB_HEAT
        if h % 2 == 1:
            dumb_mode = "DESORB_HEAT"
            # Full electric heating without waste-heat integration
            dumb_kwh = calculate_e_heat(t_amb, t_furnace, use_waste_heat=False)
        else:
            dumb_mode = "ADSORB_COOL"
            dumb_kwh = calculate_e_cool(t_amb)

        # Switching penalty assumption: 15.0 kWh whenever mode changes between consecutive hours
        if prev_dumb_mode is not None and dumb_mode != prev_dumb_mode:
            dumb_kwh += SWITCHING_PENALTY_KWH
        prev_dumb_mode = dumb_mode

        # --- B. AI Predictive Scheduler ---
        ai_mode = "ADSORB_COOL" if h in cool_hours_set else "DESORB_HEAT"

        if ai_mode == "DESORB_HEAT":
            t_target = BED_TARGET_HEAT_C  # Confirmed: 72.0°C
            ai_kwh = calculate_e_heat(t_amb, t_furnace, use_waste_heat=True)
        else:
            t_target = BED_TARGET_COOL_C  # Confirmed: 35.0°C
            ai_kwh = calculate_e_cool(t_amb)

        # Switching penalty assumption: 15.0 kWh whenever mode changes between consecutive hours
        if prev_ai_mode is not None and ai_mode != prev_ai_mode:
            ai_kwh += SWITCHING_PENALTY_KWH
        prev_ai_mode = ai_mode

        # Bed temperature recorded at current hour
        recorded_bed_temp = bed_temp_c

        # Confirmed 1st-order thermal lag update: bed_temp_c = bed_temp_c + (T_target - bed_temp_c) / 2.0
        bed_temp_c = bed_temp_c + (t_target - bed_temp_c) / 2.0

        dumb_timer_total_kwh += dumb_kwh
        ai_scheduler_total_kwh += ai_kwh

        hourly_data.append(HourlyDataPoint(
            hour=hour_str,
            ambient_temp_c=round(t_amb, 1),
            furnace_temp_c=round(t_furnace, 1),
            bed_temp_c=round(recorded_bed_temp, 1),
            mode=ai_mode,
            dumb_kwh=round(dumb_kwh),
            ai_kwh=round(ai_kwh)
        ))

    # 5. Total Energy & Savings
    dumb_timer_total_kwh = round(dumb_timer_total_kwh)
    ai_scheduler_total_kwh = round(ai_scheduler_total_kwh)
    savings_pct = ((dumb_timer_total_kwh - ai_scheduler_total_kwh) / max(dumb_timer_total_kwh, 1.0)) * 100.0
    energy_savings_pct = round(savings_pct, 1)

    city_display = request.city_name if request.city_name else "Bhopal / Mandideep"

    return ScheduleThermalResponse(
        city=city_display,
        dumb_timer_total_kwh=dumb_timer_total_kwh,
        ai_scheduler_total_kwh=ai_scheduler_total_kwh,
        energy_savings_pct=energy_savings_pct,
        spike_alert_triggered=spike_alert_triggered,
        spike_action_message=spike_action_message,
        hourly_data=hourly_data
    )
