import React, { useState } from 'react';
import { FactoryPreset, SimulationInput } from '../types';
import { AlertTriangle, RotateCcw, ChevronDown, ChevronUp } from 'lucide-react';

interface EngineerInputPanelProps {
  presets: FactoryPreset[];
  selectedPresetId: string;
  onSelectPreset: (presetId: string) => void;
  input: SimulationInput;
  onChange: (updated: SimulationInput) => void;
  onToggleSulfurSpike: () => void;
  onResetPreset: () => void;
  highlightedZone: 'inputs' | 'safety' | null;
}

interface SliderControlProps {
  label: string;
  value: number;
  unit: string;
  min: number;
  max: number;
  step: number;
  onChange: (val: number) => void;
  danger?: boolean;
  hint?: string;
}

const SliderControl: React.FC<SliderControlProps> = ({
  label,
  value,
  unit,
  min,
  max,
  step,
  onChange,
  danger = false,
  hint,
}) => {
  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between gap-2">
        <label className="text-xs font-medium text-[#C9D8CE]">{label}</label>
        <div className="flex items-center gap-1.5">
          <input
            type="number"
            value={value}
            min={min}
            max={max}
            step={step}
            aria-label={label}
            onChange={(e) => {
              const parsed = parseFloat(e.target.value);
              if (!isNaN(parsed)) onChange(parsed);
            }}
            className={`w-20 text-right font-mono-tech text-xs font-semibold px-2 py-1 rounded border focus:outline-none focus:ring-1 ${
              danger
                ? 'border-red-500/60 text-red-300 bg-red-950/60 focus:ring-red-400'
                : 'border-[#2E3D34] text-[#F1F6F2] bg-[#0D1310] focus:ring-[#10B981]'
            }`}
          />
          <span className="font-mono-tech text-[11px] text-[#83998B] w-10">
            {unit}
          </span>
        </div>
      </div>

      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={Math.min(max, Math.max(min, value))}
        onChange={(e) => onChange(parseFloat(e.target.value))}
        className={`industrial-slider ${danger ? 'slider-danger' : ''}`}
      />

      {hint && (
        <div className={`text-[11px] ${danger ? 'text-red-400 font-medium' : 'text-[#819689]'}`}>
          {hint}
        </div>
      )}
    </div>
  );
};

export const EngineerInputPanel: React.FC<EngineerInputPanelProps> = ({
  presets,
  selectedPresetId,
  onSelectPreset,
  input,
  onChange,
  onToggleSulfurSpike,
  onResetPreset,
  highlightedZone,
}) => {
  const [showSpecs, setShowSpecs] = useState(false);
  const isHighSulfur = input.so2Ppm > 600;

  const updateField = (field: keyof SimulationInput, val: number) => {
    onChange({
      ...input,
      presetId: 'custom',
      [field]: val,
    });
  };

  return (
    <aside
      className={`bg-[#141C18]/92 backdrop-blur-sm rounded-xl border transition-all p-5 flex flex-col gap-5 ${
        highlightedZone === 'inputs'
          ? 'border-[#10B981] ring-2 ring-[#10B981]/30'
          : 'border-[#25322A]'
      }`}
    >
      {/* Factory Selector */}
      <div>
        <div className="flex items-center justify-between mb-2">
          <h2 className="text-sm font-semibold text-[#F1F6F2]">
            Chimney Readings
          </h2>
          <button
            type="button"
            onClick={onResetPreset}
            className="inline-flex items-center gap-1 text-xs text-[#91A698] hover:text-[#F1F6F2] transition-colors cursor-pointer"
          >
            <RotateCcw className="w-3 h-3" />
            <span>Reset</span>
          </button>
        </div>

        <select
          aria-label="Choose factory preset"
          value={selectedPresetId}
          onChange={(e) => onSelectPreset(e.target.value)}
          className="w-full text-xs font-medium bg-[#0D1310] hover:bg-[#111915] text-[#F1F6F2] border border-[#2C3B32] rounded-lg px-3 py-2.5 focus:outline-none focus:ring-2 focus:ring-[#10B981] cursor-pointer"
        >
          {presets.map((p) => (
            <option key={p.id} value={p.id} className="bg-[#141C18] text-[#F1F6F2]">
              {p.name}
            </option>
          ))}
          <option value="custom" className="bg-[#141C18] text-[#F1F6F2]">
            Custom Plant Values
          </option>
        </select>
      </div>

      {/* Sliders — Plain Operator Language */}
      <div className="space-y-4 border-t border-[#243129] pt-4">
        <SliderControl
          label="CO₂ in Exhaust"
          value={input.co2Percent}
          unit="%"
          min={4}
          max={30}
          step={0.5}
          onChange={(v) => updateField('co2Percent', v)}
        />

        <SliderControl
          label="Sulfur (SO₂)"
          value={input.so2Ppm}
          unit="ppm"
          min={50}
          max={1200}
          step={10}
          danger={isHighSulfur}
          hint={
            isHighSulfur
              ? 'Above 600 ppm — AI Safety Valve diverting gas'
              : 'Safe below 600 ppm'
          }
          onChange={(v) => updateField('so2Ppm', v)}
        />

        <SliderControl
          label="Exhaust Heat"
          value={input.smokeTempC}
          unit="°C"
          min={80}
          max={180}
          step={5}
          onChange={(v) => updateField('smokeTempC', v)}
        />

        <SliderControl
          label="Gas Flow Rate"
          value={input.flowRateNm3Hr}
          unit="Nm³/h"
          min={5000}
          max={35000}
          step={500}
          onChange={(v) => updateField('flowRateNm3Hr', v)}
        />

        <SliderControl
          label="Steam / Moisture"
          value={input.moisturePercent}
          unit="%"
          min={5}
          max={25}
          step={0.5}
          onChange={(v) => updateField('moisturePercent', v)}
        />

        <SliderControl
          label="Carbon Credit Rate"
          value={input.carbonCreditInrPerTonne}
          unit="₹/t"
          min={1000}
          max={5000}
          step={100}
          onChange={(v) => updateField('carbonCreditInrPerTonne', v)}
        />
      </div>

      {/* One-Click Safety Test Action */}
      <div
        className={`pt-4 border-t border-[#243129] rounded-lg transition-all ${
          highlightedZone === 'safety'
            ? 'ring-2 ring-amber-400 ring-offset-4 ring-offset-[#141C18]'
            : ''
        }`}
      >
        <button
          type="button"
          onClick={onToggleSulfurSpike}
          className={`w-full py-2.5 px-4 rounded-lg text-xs font-semibold flex items-center justify-center gap-2 transition-colors cursor-pointer ${
            isHighSulfur
              ? 'bg-red-600 hover:bg-red-500 text-white'
              : 'bg-amber-500/15 hover:bg-amber-500/25 text-amber-300 border border-amber-500/35'
          }`}
        >
          <AlertTriangle className="w-3.5 h-3.5" />
          <span>
            {isHighSulfur
              ? 'Clear Sulfur Spike (Back to 400 ppm)'
              : 'Test Sulfur Spike (720 ppm)'}
          </span>
        </button>
      </div>

      {/* Collapsible Engineering Notes */}
      <div className="border-t border-[#243129] pt-3">
        <button
          type="button"
          onClick={() => setShowSpecs((prev) => !prev)}
          className="w-full flex items-center justify-between text-xs font-medium text-[#8FA396] hover:text-[#F1F6F2] cursor-pointer"
        >
          <span>Engineering basis</span>
          {showSpecs ? (
            <ChevronUp className="w-3.5 h-3.5" />
          ) : (
            <ChevronDown className="w-3.5 h-3.5" />
          )}
        </button>
        {showSpecs && (
          <p className="mt-2 text-xs text-[#9BB0A3] leading-relaxed">
            Extended Langmuir competitive adsorption model: MFM-300(Al) sulfur
            guard bed + CALF-20 rotary honeycomb wheel (35°C adsorb / 70°C
            release) vs legacy 135°C MEA amine.
          </p>
        )}
      </div>
    </aside>
  );
};
