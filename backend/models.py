"""
models.py - Pydantic Request and Response Models for VayuMOF AI / CarbonSetu AI

Strictly implements the API contract specified in docs/ARCHITECTURE_AND_API.md.
Includes rigorous validation for flow rates, gas concentrations, and market prices.
Provides a standard-library fallback so that validation works in environments
where pydantic is not yet installed.
"""

from typing import List, Optional, Any, Dict

try:
    from pydantic import BaseModel, Field, field_validator
    PYDANTIC_AVAILABLE = True
except ImportError:
    PYDANTIC_AVAILABLE = False

    class BaseModel:
        def __init__(self, **kwargs):
            for key, val in kwargs.items():
                setattr(self, key, val)
            if hasattr(self, "validate_inputs"):
                self.validate_inputs()

        def model_dump(self) -> Dict[str, Any]:
            return self.__dict__.copy()

        def dict(self) -> Dict[str, Any]:
            return self.model_dump()


# --- Presets Models ---

class PlantPreset(BaseModel):
    id: str
    name: str
    city: Optional[str] = None
    sector: Optional[str] = None
    lat: float
    lon: float
    co2_percent: float
    so2_ppm: float
    moisture_percent: float
    flow_rate_nm3_hr: float
    flue_temp_c: float


class MOFPreset(BaseModel):
    id: str
    name: str
    role: str
    metal_node: Optional[str] = None
    delta_h_kj_mol: float
    regen_temp_c: float
    cp_kj_kg_k: Optional[float] = None
    q_max_mmol_g: Optional[float] = None
    hydrophobic: Optional[bool] = None
    acid_stable: Optional[bool] = None
    surface_area_m2_g: Optional[float] = None
    notes: Optional[str] = None
    source: Optional[str] = None
    # New metadata fields from updated mofs.json
    data_status: Optional[str] = None
    q_max_basis: Optional[str] = None
    working_capacity_mmol_g: Optional[float] = None
    delta_h_scope: Optional[str] = None
    regen_temp_status: Optional[str] = None
    cp_status: Optional[str] = None
    acid_stability_note: Optional[str] = None
    source_note: Optional[str] = None


class PresetsResponse(BaseModel):
    plants: List[PlantPreset]
    mofs: List[MOFPreset]


# --- Cascade Simulation Models (Problem 3) ---

class CascadeSimulateRequest(BaseModel):
    plant_id: str
    co2_percent: float
    so2_ppm: float
    moisture_percent: float
    flow_rate_nm3_hr: float
    flue_temp_c: float
    guard_mof: str
    capture_mof: str
    ccts_price_inr_per_tonne: float

    def validate_inputs(self):
        """Validates physical bounds for request parameters."""
        if self.flow_rate_nm3_hr <= 0:
            raise ValueError(f"flow_rate_nm3_hr must be strictly positive (> 0), got {self.flow_rate_nm3_hr}")
        if not (0.0 <= self.co2_percent <= 100.0):
            raise ValueError(f"co2_percent must be between 0.0 and 100.0, got {self.co2_percent}")
        if self.so2_ppm < 0:
            raise ValueError(f"so2_ppm must be non-negative (>= 0), got {self.so2_ppm}")
        if not (0.0 <= self.moisture_percent <= 100.0):
            raise ValueError(f"moisture_percent must be between 0.0 and 100.0, got {self.moisture_percent}")
        if self.ccts_price_inr_per_tonne < 0:
            raise ValueError(f"ccts_price_inr_per_tonne must be non-negative (>= 0), got {self.ccts_price_inr_per_tonne}")

    if PYDANTIC_AVAILABLE:
        @field_validator("flow_rate_nm3_hr")
        @classmethod
        def check_flow_rate(cls, v: float) -> float:
            if v <= 0:
                raise ValueError(f"flow_rate_nm3_hr must be strictly positive (> 0), got {v}")
            return v

        @field_validator("co2_percent", "moisture_percent")
        @classmethod
        def check_percentages(cls, v: float) -> float:
            if not (0.0 <= v <= 100.0):
                raise ValueError(f"Percentage must be between 0.0 and 100.0, got {v}")
            return v

        @field_validator("so2_ppm", "ccts_price_inr_per_tonne")
        @classmethod
        def check_non_negative(cls, v: float) -> float:
            if v < 0:
                raise ValueError(f"Value must be non-negative (>= 0), got {v}")
            return v


class CascadeSimulateResponse(BaseModel):
    stage1_dust_removal_pct: float
    stage2_guard_mof: str
    stage2_so2_captured_pct: float
    stage2_breakthrough_hours: float
    bypass_valve_triggered: bool
    stage3_capture_mof: str
    stage3_co2_captured_tonnes_per_year: float
    co2_capture_efficiency_pct: float
    energy_mof_kwh_per_tonne: float
    energy_mea_amine_kwh_per_tonne: float
    blower_parasitic_kwh_per_tonne: float
    annual_ccts_revenue_lakhs: float
    annual_byproduct_revenue_lakhs: float
    annual_opex_lakhs: float
    net_profit_lakhs_per_year: float
    payback_years: float
    # New fields for outlet SO2 monitoring
    outlet_so2_ppm: float
    outlet_so2_alert: bool


# --- Thermal Scheduler Models (Problem 2) - Contract Reserved ---

class HourlyDataPoint(BaseModel):
    hour: str
    ambient_temp_c: float
    furnace_temp_c: float
    bed_temp_c: float
    mode: str
    dumb_kwh: float
    ai_kwh: float


class ScheduleThermalRequest(BaseModel):
    lat: float
    lon: float
    city_name: str
    base_furnace_temp_c: float
    simulate_spike: bool = False


class ScheduleThermalResponse(BaseModel):
    city: str
    dumb_timer_total_kwh: float
    ai_scheduler_total_kwh: float
    energy_savings_pct: float
    spike_alert_triggered: bool
    spike_action_message: str
    hourly_data: List[HourlyDataPoint]
