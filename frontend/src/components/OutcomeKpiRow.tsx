import React from 'react';
import { CascadeSimulationResult } from '../types';

interface OutcomeKpiRowProps {
  result: CascadeSimulationResult;
  highlighted: boolean;
}

export const OutcomeKpiRow: React.FC<OutcomeKpiRowProps> = ({
  result,
  highlighted,
}) => {
  return (
    <section
      aria-label="Key Plant Outcomes"
      className={`bg-[#141C18]/92 backdrop-blur-sm rounded-xl border transition-all grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-[#243129] ${
        highlighted
          ? 'border-[#10B981] ring-2 ring-[#10B981]/30'
          : 'border-[#25322A]'
      }`}
    >
      {/* 1. Net Annual Profit */}
      <div className="p-5">
        <div className="text-xs font-medium text-[#8FA396]">Annual Net Profit</div>
        <div className="mt-1.5 flex items-baseline gap-1.5">
          <span className="font-mono-tech text-2xl font-semibold text-[#34D399]">
            ₹{result.netAnnualProfitLakhsYr} L
          </span>
          <span className="text-xs text-[#7E9486]">/ yr</span>
        </div>
        <div className="mt-2 text-xs text-[#9BB0A3] font-mono-tech">
          CCTS ₹{result.cctsRevenueLakhsYr}L · Gypsum ₹{result.gypsumRevenueLakhsYr}L
        </div>
      </div>

      {/* 2. Payback Period */}
      <div className="p-5">
        <div className="text-xs font-medium text-[#8FA396]">Skid Payback Period</div>
        <div className="mt-1.5 flex items-baseline gap-1.5">
          <span className="font-mono-tech text-2xl font-semibold text-[#F1F6F2]">
            {result.paybackPeriodYears}
          </span>
          <span className="text-xs text-[#7E9486]">years</span>
        </div>
        <div className="mt-2 text-xs text-[#9BB0A3]">
          Turnkey 2-container unit · Opex ₹{result.annualOpexLakhsYr}L/yr
        </div>
      </div>

      {/* 3. CO2 Captured */}
      <div className="p-5">
        <div className="text-xs font-medium text-[#8FA396]">Pure CO₂ Captured</div>
        <div className="mt-1.5 flex items-baseline gap-1.5">
          <span className="font-mono-tech text-2xl font-semibold text-[#F1F6F2]">
            {result.co2CapturedTonnesPerYear.toLocaleString()}
          </span>
          <span className="text-xs text-[#7E9486]">t / yr</span>
        </div>
        <div className="mt-2 text-xs text-[#9BB0A3] font-mono-tech">
          Gypsum output: {result.gypsumProducedTonnesPerYear} t/yr
        </div>
      </div>

      {/* 4. Thermal Energy Savings */}
      <div className="p-5">
        <div className="text-xs font-medium text-[#8FA396]">Regeneration Energy</div>
        <div className="mt-1.5 flex items-baseline gap-2">
          <span className="font-mono-tech text-2xl font-semibold text-[#F1F6F2]">
            {result.calf20RegenEnergyKwhPerTonne}
          </span>
          <span className="text-xs text-[#7E9486]">kWh/t</span>
          <span className="text-xs font-mono-tech font-medium text-[#34D399]">
            -{result.energyReductionPercent}%
          </span>
        </div>
        <div className="mt-2 text-xs text-[#9BB0A3] font-mono-tech">
          vs {result.meaAmineRegenEnergyKwhPerTonne} kWh/t Amine · Blower {result.blowerPowerKwhPerTonne} kWh/t
        </div>
      </div>
    </section>
  );
};
