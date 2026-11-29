"""
data_loader.py - Data Loader for Indian Factory Profiles & MOF Specifications

Reads existing data files:
- data/plants.json
- data/mofs.json

Strictly adheres to team rules:
- Does NOT modify any files in /data.
- Does NOT silently substitute fallback data if preset files are missing or invalid.
- Makes any fallback explicit and distinguished from verified disk loading.
"""

import json
import logging
from pathlib import Path
from typing import Dict, Any, List, Tuple

logger = logging.getLogger(__name__)

# Base path to root /data directory
DATA_DIR = Path(__file__).resolve().parent.parent / "data"
PLANTS_FILE = DATA_DIR / "plants.json"
MOFS_FILE = DATA_DIR / "mofs.json"


class PresetLoadError(Exception):
    """Raised when required preset files cannot be loaded from disk."""
    pass


def load_presets_from_disk() -> Tuple[List[Dict[str, Any]], List[Dict[str, Any]]]:
    """
    Loads plants.json and mofs.json directly from disk.
    Raises PresetLoadError if either file is missing or invalid JSON.
    Never silently substitutes fallback data.
    """
    if not PLANTS_FILE.exists():
        raise PresetLoadError(
            f"Required plants preset file not found at: {PLANTS_FILE}. "
            "Cannot load factory presets without valid data/plants.json."
        )

    if not MOFS_FILE.exists():
        raise PresetLoadError(
            f"Required MOFs preset file not found at: {MOFS_FILE}. "
            "Cannot load MOF presets without valid data/mofs.json."
        )

    try:
        with open(PLANTS_FILE, "r", encoding="utf-8") as f:
            plants_data = json.load(f)
    except Exception as e:
        raise PresetLoadError(f"Failed to parse {PLANTS_FILE} as JSON: {e}") from e

    try:
        with open(MOFS_FILE, "r", encoding="utf-8") as f:
            mofs_data = json.load(f)
    except Exception as e:
        raise PresetLoadError(f"Failed to parse {MOFS_FILE} as JSON: {e}") from e

    if not isinstance(plants_data, list):
        raise PresetLoadError(f"Expected list in {PLANTS_FILE}, got {type(plants_data).__name__}")
    if not isinstance(mofs_data, list):
        raise PresetLoadError(f"Expected list in {MOFS_FILE}, got {type(mofs_data).__name__}")

    logger.info(
        "Successfully loaded %d plants and %d MOFs from disk (%s)",
        len(plants_data), len(mofs_data), DATA_DIR
    )
    return plants_data, mofs_data


def load_presets(allow_explicit_fallback: bool = False) -> Dict[str, Any]:
    """
    Primary API helper for GET /api/presets.
    Returns dictionary with exact contract keys: {"plants": [...], "mofs": [...]}.
    If allow_explicit_fallback is False, fails with PresetLoadError on disk error.
    """
    try:
        plants, mofs = load_presets_from_disk()
        return {
            "plants": plants,
            "mofs": mofs,
            "_source": "disk"
        }
    except PresetLoadError as err:
        if not allow_explicit_fallback:
            raise
        logger.warning(
            "EXPLICIT FALLBACK ACTIVATED: Unable to load presets from disk (%s). "
            "Returning hardcoded fallback presets.", err
        )
        plants, mofs = get_hardcoded_fallback()
        return {
            "plants": plants,
            "mofs": mofs,
            "_source": "in_memory_fallback",
            "_fallback_warning": str(err)
        }


def get_hardcoded_fallback() -> Tuple[List[Dict[str, Any]], List[Dict[str, Any]]]:
    """
    Explicit fallback presets matching exact structure for isolated unit testing.
    Marked explicitly to prevent silent substitution.
    """
    plants = [
        {
            "id": "mandideep_sponge_iron",
            "name": "Mandideep Sponge Iron Unit (MP)",
            "city": "Bhopal / Mandideep",
            "sector": "Sponge Iron (DRI)",
            "lat": 23.10,
            "lon": 77.51,
            "co2_percent": 14.0,
            "so2_ppm": 400.0,
            "moisture_percent": 12.0,
            "flow_rate_nm3_hr": 15000.0,
            "flue_temp_c": 115.0
        }
    ]
    mofs = [
        {
            "id": "calf_20",
            "name": "CALF-20 (Zn-based)",
            "role": "co2_capture",
            "metal_node": "Zinc (Zn)",
            "delta_h_kj_mol": -39.0,
            "regen_temp_c": 70.0,
            "cp_kj_kg_k": 1.0,
            "q_max_mmol_g": 4.0,
            "hydrophobic": True,
            "acid_stable": False
        },
        {
            "id": "mfm_300",
            "name": "MFM-300 (Al-based)",
            "role": "guard_bed",
            "metal_node": "Aluminum (Al)",
            "delta_h_kj_mol": -35.0,
            "regen_temp_c": 75.0,
            "cp_kj_kg_k": 0.95,
            "q_max_mmol_g": 2.8,
            "hydrophobic": False,
            "acid_stable": True
        }
    ]
    return plants, mofs
