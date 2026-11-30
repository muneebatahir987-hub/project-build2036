import {
  FactoryPreset,
  SimulationInput,
  CascadeSimulationResult,
  ThermalScheduleResult,
  HourlyThermalPoint,
} from './types';

const BACKEND_BASE_URL =
  (import.meta as { env?: { VITE_API_URL?: string } }).env?.VITE_API_URL ||
  'http://localhost:8000';

export const FACTORY_PRESETS: FactoryPreset[] = [
  {
    id: 'mandideep_sponge_iron',
    name: 'Mandideep Sponge Iron Unit (MP)',
    stateCode: 'MP',
    locationName: 'Bhopal / Mandideep, MP',
    lat: 23.10,
    lon: 77.51,
    co2Percent: 14.0,
    so2Ppm: 400,
    moisturePercent: 12.0,
    flowRateNm3Hr: 15000,
    smokeTempC: 115,
    carbonCreditInrPerTonne: 3000,
  },
  {
    id: 'raipur_cement',
    name: 'Raipur Cement Kiln (CG)',
    stateCode: 'CG',
    locationName: 'Raipur Industrial Cluster, CG',
    lat: 21.25,
    lon: 81.63,
    co2Percent: 18.0,
    so2Ppm: 320,
    moisturePercent: 10.0,
    flowRateNm3Hr: 18000,
    smokeTempC: 125,
    carbonCreditInrPerTonne: 3000,
  },
  {
    id: 'jamshedpur_steel',
    name: 'Jamshedpur Steel Works (JH)',
    stateCode: 'JH',
    locationName: 'Jamshedpur, JH',
    lat: 22.80,
    lon: 86.20,
    co2Percent: 22.0,
    so2Ppm: 550,
    moisturePercent: 14.0,
    flowRateNm3Hr: 20000,
    smokeTempC: 135,
    carbonCreditInrPerTonne: 3000,
  },
  {
    id: 'korba_thermal',
    name: 'Korba Captive Thermal Unit (CG)',
    stateCode: 'CG',
    locationName: 'Korba, CG',
    lat: 22.35,
    lon: 82.68,
    co2Percent: 13.0,
    so2Ppm: 680,
    moisturePercent: 11.0,
    flowRateNm3Hr: 22000,
    smokeTempC: 130,
    carbonCreditInrPerTonne: 3000,
  },
];

function buildBypassReason(so2Ppm: number, breakthroughHours: number): string {
  if (so2Ppm > 600 && breakthroughHours < 6.0) {
    return `High Sulfur (${so2Ppm} ppm > 600) & Guard Bed Low (${breakthroughHours}h < 6h) → Switched to Backup Guard Bed`;
  }
  if (so2Ppm > 600) {
    return `High Sulfur (${so2Ppm} ppm > 600 ppm limit) → Switched to Backup Guard Bed`;
  }
  if (breakthroughHours < 6.0) {
    return `Guard Bed Near Saturation (${breakthroughHours}h < 6h) → Switched to Backup Guard Bed`;
  }
  return 'Normal Operation — Guard Bed Protecting Stage 3 (CALF-20)';
}

/**
 * Local Extended Langmuir + CALF-20 & MFM-300 Cascade Physics Engine
 * Matches docs/FATIMA_BACKEND_FAQ_AND_FORMULAS.md 1:1 when http://localhost:8000 is offline.
 */
export function computeLocalCascadePhysics(
  input: SimulationInput,
  source: 'fastapi-localhost' | 'local-physics-engine' = 'local-physics-engine'
): CascadeSimulationResult {
  const operatingHoursPerYear = 8000;

  // Stage 2: MFM-300(Al) Sulfur Guard Bed (1,250 kg @ 0.20 kg SO2/kg MOF = 250 kg capacity)
  const mDotSo2KgHr =
    input.flowRateNm3Hr * (input.so2Ppm / 1_000_000) * (64.06 / 22.414);
  const guardCapacityKg = 1250 * 0.2;
  const stage2BreakthroughHours = Number(
    Math.min(48, guardCapacityKg / Math.max(mDotSo2KgHr, 0.01)).toFixed(1)
  );

  const bypassValveTriggered =
    input.so2Ppm > 600 || stage2BreakthroughHours < 6.0;
  const bypassReason = buildBypassReason(input.so2Ppm, stage2BreakthroughHours);

  // Stage 3: CALF-20 Extended Langmuir at cooled adsorption temp (~35°C + small flue temp penalty)
  const pCo2 = (input.co2Percent / 100) * 1.013;
  const pH2o = (input.moisturePercent / 100) * 1.013 * 0.15;
  const pSo2Residual = (input.so2Ppm / 1_000_000) * 1.013 * (1.0 - 0.975);

  const tAdsK = 308.0 + Math.max(0, (input.smokeTempC - 100) * 0.25);
  const bCo2 =
    4.2 * Math.exp((39000 / 8.314) * (1 / tAdsK - 1 / 298.15));
  const qCo2 =
    (4.0 * bCo2 * pCo2) / (1 + bCo2 * pCo2 + 0.45 * pH2o + 8.0 * pSo2Residual);

  const efficiencyPct = Math.min(
    95.0,
    Math.max(65.0, 65.0 + (qCo2 / 4.0) * 32.0)
  );

  const co2TonnesHr =
    input.flowRateNm3Hr *
    (input.co2Percent / 100) *
    (44.01 / 22.414) *
    0.001 *
    (efficiencyPct / 100);
  const co2CapturedTonnesPerYear = Math.round(
    co2TonnesHr * operatingHoursPerYear
  );

  // Gypsum byproduct from 97.5% captured SO2 (CaSO4·2H2O 172.17 / SO2 64.06 = 2.688)
  const so2CapturedTonnesYr =
    (mDotSo2KgHr * 0.975 * operatingHoursPerYear) / 1000;
  const gypsumProducedTonnesPerYear = Math.round(
    so2CapturedTonnesYr * (172.17 / 64.06)
  );

  // Honeycomb Blower Parasitic Power (ΔP = 10 kPa, η = 0.72)
  const pressureDropKpa = 10.0;
  const pBlowerKw = ((input.flowRateNm3Hr / 3600) * 10000) / (0.72 * 1000);
  const blowerPowerKwhPerTonne = Math.round(
    pBlowerKw / Math.max(co2TonnesHr, 0.1)
  );

  // CALF-20 Thermal Regeneration + Blower Power (combined in energy_mof_kwh_per_tonne)
  const qSensibleKj = 6500 * 1.0 * 35.0;
  const qDesorbKj = (1_000_000 / 44.01) * 39.0;
  const regenThermalKwhPerTonne = (qSensibleKj + qDesorbKj) / 3600;
  const calf20RegenEnergyKwhPerTonne = Math.round(
    regenThermalKwhPerTonne + blowerPowerKwhPerTonne
  );
  const meaAmineRegenEnergyKwhPerTonne = 890;
  const energyReductionPercent = Math.round(
    ((meaAmineRegenEnergyKwhPerTonne - calf20RegenEnergyKwhPerTonne) /
      meaAmineRegenEnergyKwhPerTonne) *
      100
  );

  // Financial Model (CAPEX = ₹1,200L, Electricity = ₹7/kWh electrical-only, Gypsum = ₹1,200/t)
  const cctsRevenueLakhsYr = Number(
    ((co2CapturedTonnesPerYear * input.carbonCreditInrPerTonne) / 100000).toFixed(1)
  );
  const gypsumRevenueLakhsYr = Number(
    ((gypsumProducedTonnesPerYear * 1200) / 100000).toFixed(1)
  );

  // Electrical demand = blower + ~35% of thermal duty (waste-heat assisted heat-pump COP ~3)
  const electricalKwhPerTonne =
    blowerPowerKwhPerTonne + regenThermalKwhPerTonne * 0.35;
  const annualOpexLakhsYr = Number(
    ((co2CapturedTonnesPerYear * electricalKwhPerTonne * 7.0) / 100000 + 35).toFixed(1)
  );

  const netAnnualProfitLakhsYr = Number(
    (cctsRevenueLakhsYr + gypsumRevenueLakhsYr - annualOpexLakhsYr).toFixed(1)
  );
  const capexLakhs = 1200;
  const paybackPeriodYears = Number(
    Math.max(1.2, capexLakhs / Math.max(netAnnualProfitLakhsYr, 20)).toFixed(1)
  );

  return {
    co2CapturedTonnesPerYear,
    gypsumProducedTonnesPerYear,
    stage2BreakthroughHours,
    bypassValveTriggered,
    bypassReason,
    calf20RegenEnergyKwhPerTonne,
    meaAmineRegenEnergyKwhPerTonne,
    energyReductionPercent,
    blowerPowerKwhPerTonne,
    pressureDropKpa,
    cctsRevenueLakhsYr,
    gypsumRevenueLakhsYr,
    annualOpexLakhsYr,
    netAnnualProfitLakhsYr,
    paybackPeriodYears,
    stage1EfficiencyPercent: 99.2,
    stage2DynamicCapacityMolKg: 3.1,
    stage3WorkingCapacityMolKg: Number((qCo2 * 0.76).toFixed(2)),
    backendSource: source,
  };
}

/**
 * 1. GET /api/presets (matches { plants, mofs } contract with instant fallback)
 */
export async function fetchFactoryPresets(): Promise<{
  presets: FactoryPreset[];
  isBackendLive: boolean;
}> {
  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 1400);
    const res = await fetch(`${BACKEND_BASE_URL}/api/presets`, {
      signal: controller.signal,
    });
    clearTimeout(timeout);
    if (res.ok) {
      const data = await res.json();
      const rawPlants = Array.isArray(data) ? data : data?.plants;
      if (Array.isArray(rawPlants) && rawPlants.length > 0) {
        const mapped: FactoryPreset[] = rawPlants.map((p: any) => ({
          id: p.id,
          name: p.name,
          stateCode: p.stateCode || (p.city?.includes('CG') ? 'CG' : 'MP'),
          locationName: p.locationName || p.city || p.name,
          lat: p.lat,
          lon: p.lon,
          co2Percent: p.co2_percent ?? p.co2Percent,
          so2Ppm: p.so2_ppm ?? p.so2Ppm,
          moisturePercent: p.moisture_percent ?? p.moisturePercent,
          flowRateNm3Hr: p.flow_rate_nm3_hr ?? p.flowRateNm3Hr,
          smokeTempC: p.flue_temp_c ?? p.smokeTempC,
          carbonCreditInrPerTonne: p.carbonCreditInrPerTonne ?? 3000,
        }));
        return { presets: mapped, isBackendLive: true };
      }
    }
  } catch {
    // Fallback to built-in Indian SME presets
  }
  return { presets: FACTORY_PRESETS, isBackendLive: false };
}

/**
 * 2. POST /api/simulate-cascade (matches docs/ARCHITECTURE_AND_API.md contract)
 */
export async function runCascadeSimulation(
  input: SimulationInput
): Promise<CascadeSimulationResult> {
  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 1600);
    const payload = {
      plant_id: input.presetId,
      co2_percent: input.co2Percent,
      so2_ppm: input.so2Ppm,
      moisture_percent: input.moisturePercent,
      flow_rate_nm3_hr: input.flowRateNm3Hr,
      flue_temp_c: input.smokeTempC,
      guard_mof: 'mfm_300',
      capture_mof: 'calf_20',
      ccts_price_inr_per_tonne: input.carbonCreditInrPerTonne,
    };
    const res = await fetch(`${BACKEND_BASE_URL}/api/simulate-cascade`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
      signal: controller.signal,
    });
    clearTimeout(timeout);
    if (res.ok) {
      const d = await res.json();
      const localRef = computeLocalCascadePhysics(input, 'fastapi-localhost');
      const mofEnergy = d.energy_mof_kwh_per_tonne ?? localRef.calf20RegenEnergyKwhPerTonne;
      const meaEnergy = d.energy_mea_amine_kwh_per_tonne ?? 890;
      const breakthrough = d.stage2_breakthrough_hours ?? localRef.stage2BreakthroughHours;
      const bypass = d.bypass_valve_triggered ?? localRef.bypassValveTriggered;

      return {
        co2CapturedTonnesPerYear: d.stage3_co2_captured_tonnes_per_year ?? localRef.co2CapturedTonnesPerYear,
        gypsumProducedTonnesPerYear: localRef.gypsumProducedTonnesPerYear,
        stage2BreakthroughHours: breakthrough,
        bypassValveTriggered: bypass,
        bypassReason: buildBypassReason(input.so2Ppm, breakthrough),
        calf20RegenEnergyKwhPerTonne: Math.round(mofEnergy),
        meaAmineRegenEnergyKwhPerTonne: Math.round(meaEnergy),
        energyReductionPercent: Math.round(((meaEnergy - mofEnergy) / meaEnergy) * 100),
        blowerPowerKwhPerTonne: Math.round(d.blower_parasitic_kwh_per_tonne ?? localRef.blowerPowerKwhPerTonne),
        pressureDropKpa: 10.0,
        cctsRevenueLakhsYr: d.annual_ccts_revenue_lakhs ?? localRef.cctsRevenueLakhsYr,
        gypsumRevenueLakhsYr: d.annual_byproduct_revenue_lakhs ?? localRef.gypsumRevenueLakhsYr,
        annualOpexLakhsYr: d.annual_opex_lakhs ?? localRef.annualOpexLakhsYr,
        netAnnualProfitLakhsYr: d.net_profit_lakhs_per_year ?? localRef.netAnnualProfitLakhsYr,
        paybackPeriodYears: d.payback_years ?? localRef.paybackPeriodYears,
        stage1EfficiencyPercent: d.stage1_dust_removal_pct ?? 99.2,
        stage2DynamicCapacityMolKg: localRef.stage2DynamicCapacityMolKg,
        stage3WorkingCapacityMolKg: localRef.stage3WorkingCapacityMolKg,
        backendSource: 'fastapi-localhost',
      };
    }
  } catch {
    // Fallback to local Extended Langmuir physics calculation
  }
  return computeLocalCascadePhysics(input, 'local-physics-engine');
}

/**
 * 3. POST /api/schedule-thermal (matches docs/ARCHITECTURE_AND_API.md + dynamic AI scoring)
 */
export async function fetch24HrThermalSchedule(params: {
  lat: number;
  lon: number;
  locationName: string;
  flowRateNm3Hr: number;
  smokeTempC: number;
  furnaceSpikeActive: boolean;
}): Promise<ThermalScheduleResult> {
  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 1600);
    const payload = {
      lat: params.lat,
      lon: params.lon,
      city_name: params.locationName,
      base_furnace_temp_c: params.smokeTempC,
      simulate_spike: params.furnaceSpikeActive,
    };
    const res = await fetch(`${BACKEND_BASE_URL}/api/schedule-thermal`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
      signal: controller.signal,
    });
    clearTimeout(timeout);
    if (res.ok) {
      const d = await res.json();
      const dumbTotal = Math.round(d.dumb_timer_total_kwh);
      const aiTotal = Math.round(d.ai_scheduler_total_kwh);
      const hourlyData: HourlyThermalPoint[] = (d.hourly_data || []).map((pt: any, idx: number) => {
        const isSpike = d.spike_alert_triggered && (idx === 14 || idx === 15);
        const isCool = pt.mode === 'ADSORB_COOL';
        return {
          hourLabel: pt.hour,
          hourIndex: idx,
          ambientTempC: pt.ambient_temp_c,
          flueInletTempC: pt.furnace_temp_c,
          fixedTimerKwh: Math.round(pt.dumb_kwh),
          aiSmartSchedulerKwh: Math.round(pt.ai_kwh),
          coolingFanRpmPercent: isSpike ? 100 : isCool ? 82 : 35,
          isRegenWindow: !isCool,
        };
      });
      return {
        locationName: d.city || params.locationName,
        lat: params.lat,
        lon: params.lon,
        weatherSource: 'open-meteo-live',
        furnaceSpikeActive: Boolean(d.spike_alert_triggered),
        hourlyData,
        totalFixedKwh24h: dumbTotal,
        totalAiSmartKwh24h: aiTotal,
        electricitySavedPercent: Number(d.energy_savings_pct.toFixed(1)),
        dailyCostSavedInr: Math.round((dumbTotal - aiTotal) * 7),
      };
    }
  } catch {
    // Fallback to Open-Meteo Live Weather API + Dynamic AI Cost Scoring
  }

  let hourlyTemps: number[] = [];
  let weatherSource: 'open-meteo-live' | 'fallback-profile' = 'open-meteo-live';

  try {
    const url = `https://api.open-meteo.com/v1/forecast?latitude=${params.lat}&longitude=${params.lon}&hourly=temperature_2m&forecast_days=1&timezone=auto`;
    const res = await fetch(url);
    if (res.ok) {
      const json = await res.json();
      if (
        json?.hourly?.temperature_2m &&
        Array.isArray(json.hourly.temperature_2m) &&
        json.hourly.temperature_2m.length >= 24
      ) {
        hourlyTemps = json.hourly.temperature_2m.slice(0, 24);
      }
    }
  } catch {
    weatherSource = 'fallback-profile';
  }

  if (hourlyTemps.length < 24) {
    weatherSource = 'fallback-profile';
    hourlyTemps = [16, 15, 14, 14, 15, 17, 20, 24, 28, 31, 34, 36, 37, 38, 37, 35, 32, 29, 26, 23, 21, 19, 18, 17];
  }

  const eHeat = (amb: number, fur: number) => {
    const wasteHeatFrac = Math.min(0.6, Math.max(0.0, (fur - 95.0) / 80.0));
    return (160.0 + 0.5 * Math.max(0.0, 70.0 - amb)) * (1.0 - wasteHeatFrac);
  };
  const eCool = (amb: number) => {
    if (amb <= 25.0) return 45.0 + 1.5 * Math.max(0.0, amb - 10.0);
    return 120.0 + 3.0 * (amb - 25.0);
  };

  const furnaceTemps = hourlyTemps.map((_, h) => {
    let f = params.smokeTempC + 18.0 * Math.sin((2 * Math.PI * (h - 8)) / 24);
    if (params.furnaceSpikeActive && h === 14) f = 180.0;
    if (params.furnaceSpikeActive && h === 15) f = 165.0;
    return Number(f.toFixed(1));
  });

  // Dynamic per-hour cooling advantage scoring (no fixed day/night rule)
  const ranked = hourlyTemps
    .map((amb, h) => ({ h, adv: eHeat(amb, furnaceTemps[h]) - eCool(amb) }))
    .sort((a, b) => b.adv - a.adv);
  const coolHours = new Set(ranked.slice(0, 12).map((x) => x.h));

  if (params.furnaceSpikeActive) {
    coolHours.add(14);
    coolHours.add(15);
  }

  const hourlyData: HourlyThermalPoint[] = [];
  let totalFixedKwh24h = 0;
  let totalAiSmartKwh24h = 0;
  let prevAiCool: boolean | null = null;

  for (let hr = 0; hr < 24; hr++) {
    const ambientTempC = Number(hourlyTemps[hr].toFixed(1));
    const flueInletTempC = furnaceTemps[hr];
    const isAiCool = coolHours.has(hr);
    const isDumbHeat = hr % 2 === 1;

    // Switching penalty (15 kWh for thermal lag τ = 2.0h)
    const dumbSwitchPenalty = hr > 0 ? 15 : 0;
    const aiSwitchPenalty = prevAiCool !== null && prevAiCool !== isAiCool ? 15 : 0;
    prevAiCool = isAiCool;

    const fixedTimerKwh = Math.round(
      (isDumbHeat ? eHeat(ambientTempC, flueInletTempC) : eCool(ambientTempC)) +
        dumbSwitchPenalty
    );
    const aiSmartSchedulerKwh = Math.round(
      (isAiCool ? eCool(ambientTempC) : eHeat(ambientTempC, flueInletTempC)) +
        aiSwitchPenalty
    );

    const isSpikeHour = params.furnaceSpikeActive && (hr === 14 || hr === 15);
    const coolingFanRpmPercent = isSpikeHour ? 100 : isAiCool ? 82 : 35;

    totalFixedKwh24h += fixedTimerKwh;
    totalAiSmartKwh24h += aiSmartSchedulerKwh;

    hourlyData.push({
      hourLabel: `${hr.toString().padStart(2, '0')}:00`,
      hourIndex: hr,
      ambientTempC,
      flueInletTempC,
      fixedTimerKwh,
      aiSmartSchedulerKwh,
      coolingFanRpmPercent,
      isRegenWindow: !isAiCool,
    });
  }

  const electricitySavedPercent = Number(
    (((totalFixedKwh24h - totalAiSmartKwh24h) / totalFixedKwh24h) * 100).toFixed(1)
  );
  const dailyCostSavedInr = Math.round(
    (totalFixedKwh24h - totalAiSmartKwh24h) * 7.0
  );

  return {
    locationName: params.locationName,
    lat: params.lat,
    lon: params.lon,
    weatherSource,
    furnaceSpikeActive: params.furnaceSpikeActive,
    hourlyData,
    totalFixedKwh24h,
    totalAiSmartKwh24h,
    electricitySavedPercent,
    dailyCostSavedInr,
  };
}
