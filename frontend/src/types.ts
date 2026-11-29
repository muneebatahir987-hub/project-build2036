export interface FactoryPreset {
  id: string;
  name: string;
  stateCode: string;
  locationName: string;
  lat: number;
  lon: number;
  co2Percent: number;
  so2Ppm: number;
  moisturePercent: number;
  flowRateNm3Hr: number;
  smokeTempC: number;
  carbonCreditInrPerTonne: number;
}

export interface SimulationInput {
  presetId: string;
  co2Percent: number;
  so2Ppm: number;
  moisturePercent: number;
  smokeTempC: number;
  flowRateNm3Hr: number;
  carbonCreditInrPerTonne: number;
}

export interface CascadeSimulationResult {
  // Physics & Langmuir Adsorption metrics
  co2CapturedTonnesPerYear: number;
  gypsumProducedTonnesPerYear: number;
  stage2BreakthroughHours: number;
  bypassValveTriggered: boolean;
  bypassReason: string;
  // Energy & Pressure Metrics
  calf20RegenEnergyKwhPerTonne: number;
  meaAmineRegenEnergyKwhPerTonne: number;
  energyReductionPercent: number;
  blowerPowerKwhPerTonne: number;
  pressureDropKpa: number;
  // Financial Outcomes (in INR Lakhs)
  cctsRevenueLakhsYr: number;
  gypsumRevenueLakhsYr: number;
  annualOpexLakhsYr: number;
  netAnnualProfitLakhsYr: number;
  paybackPeriodYears: number;
  // Dynamic Stage diagnostics
  stage1EfficiencyPercent: number;
  stage2DynamicCapacityMolKg: number;
  stage3WorkingCapacityMolKg: number;
  backendSource: 'fastapi-localhost' | 'local-physics-engine';
}

export interface HourlyThermalPoint {
  hourLabel: string;
  hourIndex: number;
  ambientTempC: number;
  flueInletTempC: number;
  fixedTimerKwh: number;
  aiSmartSchedulerKwh: number;
  coolingFanRpmPercent: number;
  isRegenWindow: boolean;
}

export interface ThermalScheduleResult {
  locationName: string;
  lat: number;
  lon: number;
  weatherSource: 'open-meteo-live' | 'fallback-profile';
  furnaceSpikeActive: boolean;
  hourlyData: HourlyThermalPoint[];
  totalFixedKwh24h: number;
  totalAiSmartKwh24h: number;
  electricitySavedPercent: number;
  dailyCostSavedInr: number;
}
