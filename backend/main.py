"""
main.py - FastAPI Application for VayuMOF AI / CarbonSetu AI Backend

Exposes:
- GET  /api/presets          (Factory & MOF specification presets)
- POST /api/simulate-cascade (Problem 3: 3-stage scrubber physics, safety bypass & ROI)
- POST /api/schedule-thermal (Problem 2: Open-Meteo weather, bed thermal lag, dumb vs AI comparison & spike)

CORS is configured strictly with explicit origins.
API contract adheres 100% to docs/ARCHITECTURE_AND_API.md.
"""

import logging
from typing import Dict, Any

from data_loader import load_presets, PresetLoadError
from models import (
    PresetsResponse,
    CascadeSimulateRequest,
    CascadeSimulateResponse,
    ScheduleThermalRequest,
    ScheduleThermalResponse,
)
from physics_cascade import simulate_cascade
from thermal_scheduler import compute_schedule

# Configure structured logging
logging.basicConfig(level=logging.INFO, format="%(asctime)s [%(levelname)s] %(name)s: %(message)s")
logger = logging.getLogger("vayumof-backend")

# Allowed frontend development and preview origins
ALLOWED_ORIGINS = [
    "http://localhost:5173",  # Vite default
    "http://127.0.0.1:5173",
    "http://localhost:3000",  # React default
    "http://127.0.0.1:3000",
    "http://localhost:8501",  # Streamlit default
    "http://127.0.0.1:8501",
]

try:
    from fastapi import FastAPI, HTTPException, status
    from fastapi.middleware.cors import CORSMiddleware
    FASTAPI_AVAILABLE = True
except ImportError:
    FASTAPI_AVAILABLE = False
    logger.warning("FastAPI not installed in current environment. Mock app initialized for unit testing.")


if FASTAPI_AVAILABLE:
    app = FastAPI(
        title="VayuMOF AI / CarbonSetu AI Backend",
        description="Digital Twin & AI Optimization Copilot for SME Carbon Capture (BUILD 2036)",
        version="1.0.0"
    )

    # Strict CORS middleware (no wildcard combined with credentials)
    app.add_middleware(
        CORSMiddleware,
        allow_origins=ALLOWED_ORIGINS,
        allow_origin_regex=r"https://.*\.vercel\.app",
        allow_credentials=True,
        allow_methods=["GET", "POST", "OPTIONS"],
        allow_headers=["*"],
    )

    @app.get("/api/presets", response_model=PresetsResponse, status_code=status.HTTP_200_OK)
    def get_presets():
        """
        Loads factory and MOF presets from disk.
        Fails explicitly if preset files are missing or invalid.
        """
        try:
            presets = load_presets(allow_explicit_fallback=False)
            return presets
        except PresetLoadError as err:
            logger.error("Preset loading failed: %s", err)
            raise HTTPException(
                status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
                detail=f"Preset configuration error: {err}"
            ) from err

    @app.post("/api/simulate-cascade", response_model=CascadeSimulateResponse, status_code=status.HTTP_200_OK)
    def post_simulate_cascade(request: CascadeSimulateRequest):
        """
        Simulates 3-stage cascade scrubber performance, breakthrough time,
        safety bypass valve status, energy metrics, and annual financial ROI.
        """
        try:
            response = simulate_cascade(request)
            return response
        except Exception as err:
            logger.error("Cascade simulation error: %s", err, exc_info=True)
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"Error executing cascade simulation: {err}"
            ) from err

    @app.post("/api/schedule-thermal", response_model=ScheduleThermalResponse, status_code=status.HTTP_200_OK)
    def post_schedule_thermal(request: ScheduleThermalRequest):
        """
        Queries live 24h Open-Meteo weather, models bed thermal lag (tau = 2.0h),
        simulates diurnal furnace fluctuations and emergency 180°C feedforward spike,
        and computes AI predictive savings vs Fixed 60-min Dumb Timer baseline.
        """
        try:
            response = compute_schedule(request)
            return response
        except RuntimeError as err:
            logger.error("External weather API failure: %s", err)
            raise HTTPException(
                status_code=status.HTTP_502_BAD_GATEWAY,
                detail=f"Weather service error: {err}"
            ) from err
        except Exception as err:
            logger.error("Thermal schedule simulation error: %s", err, exc_info=True)
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"Error computing thermal schedule: {err}"
            ) from err

else:
    # Fallback container exposing handler functions when FastAPI is not yet installed
    class AppFallback:
        def get_presets(self) -> Dict[str, Any]:
            return load_presets(allow_explicit_fallback=False)

        def simulate_cascade(self, request_data: Dict[str, Any]) -> CascadeSimulateResponse:
            req = CascadeSimulateRequest(**request_data)
            return simulate_cascade(req)

        def schedule_thermal(
            self,
            request_data: Dict[str, Any],
            ambient_temps: Any = None
        ) -> ScheduleThermalResponse:
            req = ScheduleThermalRequest(**request_data)
            return compute_schedule(req, ambient_temps=ambient_temps)

    app = AppFallback()


# Convenience function for direct execution
if __name__ == "__main__":
    if FASTAPI_AVAILABLE:
        import uvicorn
        logger.info("Starting VayuMOF AI Backend on http://localhost:8000")
        uvicorn.run("main:app", host="0.0.0.0", port=8000, reload=True)
    else:
        print("FastAPI is not installed. To run the HTTP server, install dependencies:")
        print("    pip install -r requirements.txt")
        print("    uvicorn main:app --reload")
