import React, { useState, useEffect, useCallback } from 'react';
import {
  FactoryPreset,
  SimulationInput,
  CascadeSimulationResult,
  ThermalScheduleResult,
} from './types';
import {
  FACTORY_PRESETS,
  fetchFactoryPresets,
  runCascadeSimulation,
  computeLocalCascadePhysics,
  fetch24HrThermalSchedule,
} from './api';
import { WelcomeSplash } from './components/WelcomeSplash';
import { OperatorGuide, OPERATOR_GUIDE_STEPS } from './components/OperatorGuide';
import { ScrollSmokeOverlay } from './components/ScrollSmokeOverlay';
import { TopNavbar } from './components/TopNavbar';
import { EngineerInputPanel } from './components/EngineerInputPanel';
import { DigitalTwinCanvas } from './components/DigitalTwinCanvas';
import { OutcomeKpiRow } from './components/OutcomeKpiRow';
import { ThermalSchedulerTab } from './components/ThermalSchedulerTab';

export function App() {
  const [presets, setPresets] = useState<FactoryPreset[]>(FACTORY_PRESETS);
  const [selectedPresetId, setSelectedPresetId] = useState<string>(
    FACTORY_PRESETS[0].id
  );
  const [activeTab, setActiveTab] = useState<'cascade' | 'thermal'>('cascade');

  // Guided onboarding splash & step-by-step operator walkthrough
  const [showSplash, setShowSplash] = useState<boolean>(true);
  const [guideStep, setGuideStep] = useState<number | null>(null);

  // Chimney Input State (defaults to Mandideep Sponge Iron Unit)
  const [input, setInput] = useState<SimulationInput>({
    presetId: FACTORY_PRESETS[0].id,
    co2Percent: FACTORY_PRESETS[0].co2Percent,
    so2Ppm: FACTORY_PRESETS[0].so2Ppm,
    moisturePercent: FACTORY_PRESETS[0].moisturePercent,
    smokeTempC: FACTORY_PRESETS[0].smokeTempC,
    flowRateNm3Hr: FACTORY_PRESETS[0].flowRateNm3Hr,
    carbonCreditInrPerTonne: FACTORY_PRESETS[0].carbonCreditInrPerTonne,
  });

  // Simulation Output State
  const [result, setResult] = useState<CascadeSimulationResult>(() =>
    computeLocalCascadePhysics({
      presetId: FACTORY_PRESETS[0].id,
      co2Percent: FACTORY_PRESETS[0].co2Percent,
      so2Ppm: FACTORY_PRESETS[0].so2Ppm,
      moisturePercent: FACTORY_PRESETS[0].moisturePercent,
      smokeTempC: FACTORY_PRESETS[0].smokeTempC,
      flowRateNm3Hr: FACTORY_PRESETS[0].flowRateNm3Hr,
      carbonCreditInrPerTonne: FACTORY_PRESETS[0].carbonCreditInrPerTonne,
    })
  );

  // 24-Hr Thermal Scheduler State
  const [thermalSchedule, setThermalSchedule] =
    useState<ThermalScheduleResult | null>(null);
  const [loadingThermal, setLoadingThermal] = useState<boolean>(false);
  const [furnaceSpikeActive, setFurnaceSpikeActive] = useState<boolean>(false);

  // Load presets on mount
  useEffect(() => {
    fetchFactoryPresets().then(({ presets: loaded }) => {
      setPresets(loaded);
    });
  }, []);

  const currentPresetMeta =
    presets.find((p) => p.id === selectedPresetId) || presets[0];

  const simDebounceRef = React.useRef<number | null>(null);
  const executeSimulation = useCallback(async (simInput: SimulationInput) => {
    const instant = computeLocalCascadePhysics(simInput);
    setResult(instant);
    if (simDebounceRef.current) {
      window.clearTimeout(simDebounceRef.current);
    }
    simDebounceRef.current = window.setTimeout(async () => {
      const apiRes = await runCascadeSimulation(simInput);
      setResult(apiRes);
    }, 250);
  }, []);

  const loadThermalSchedule = useCallback(
    async (
      presetMeta: FactoryPreset,
      flowRateNm3Hr: number,
      smokeTempC: number,
      spike: boolean
    ) => {
      setLoadingThermal(true);
      const sched = await fetch24HrThermalSchedule({
        lat: presetMeta.lat,
        lon: presetMeta.lon,
        locationName: presetMeta.locationName,
        flowRateNm3Hr,
        smokeTempC,
        furnaceSpikeActive: spike,
      });
      setThermalSchedule(sched);
      setLoadingThermal(false);
    },
    []
  );

  useEffect(() => {
    loadThermalSchedule(
      currentPresetMeta,
      input.flowRateNm3Hr,
      input.smokeTempC,
      furnaceSpikeActive
    );
  }, [
    currentPresetMeta,
    input.flowRateNm3Hr,
    input.smokeTempC,
    furnaceSpikeActive,
    loadThermalSchedule,
  ]);

  const applyPreset = (presetId: string) => {
    setSelectedPresetId(presetId);
    if (presetId === 'custom') {
      setInput((prev) => ({ ...prev, presetId: 'custom' }));
      return;
    }
    const found = presets.find((p) => p.id === presetId);
    if (found) {
      const nextInput: SimulationInput = {
        presetId: found.id,
        co2Percent: found.co2Percent,
        so2Ppm: found.so2Ppm,
        moisturePercent: found.moisturePercent,
        smokeTempC: found.smokeTempC,
        flowRateNm3Hr: found.flowRateNm3Hr,
        carbonCreditInrPerTonne: found.carbonCreditInrPerTonne,
      };
      setInput(nextInput);
      executeSimulation(nextInput);
    }
  };

  const handleToggleSulfurSpike = () => {
    const nextSo2 = input.so2Ppm > 600 ? 400 : 720;
    const updated: SimulationInput = {
      ...input,
      presetId: 'custom',
      so2Ppm: nextSo2,
    };
    setSelectedPresetId('custom');
    setInput(updated);
    executeSimulation(updated);
  };

  const handleResetPreset = () => {
    const base = presets.find((p) => p.id === selectedPresetId) || presets[0];
    applyPreset(base.id);
  };

  const activeGuideId =
    guideStep !== null && guideStep >= 0 && guideStep < OPERATOR_GUIDE_STEPS.length
      ? OPERATOR_GUIDE_STEPS[guideStep].id
      : null;

  return (
    <div className="relative min-h-screen flex flex-col bg-dusty-dark-canvas text-[#EEF4F0]">
      {/* Subtle mineral dust texture layer */}
      <div aria-hidden="true" className="fixed inset-0 dust-grain-layer pointer-events-none z-0" />

      {/* Luminous WebGL photographic smoke: full on landing, subtle on inner pages, clears on hover & click */}
      <ScrollSmokeOverlay
        tone="dark-backdrop"
        showAmbientBank={showSplash}
        intensity={showSplash ? 1.0 : 0.24}
      />

      {/* Smooth Dusty Industrial Welcome Splash Screen */}
      <WelcomeSplash
        visible={showSplash}
        onStartGuided={() => {
          setShowSplash(false);
          setActiveTab('cascade');
          setGuideStep(0);
        }}
        onEnterDirectly={() => {
          setShowSplash(false);
        }}
      />

      {/* Clean 3-Zone Top Navigation Bar */}
      <TopNavbar
        activeTab={activeTab}
        onTabChange={(tab) => {
          setActiveTab(tab);
          if (tab === 'thermal' && guideStep !== null) {
            setGuideStep(null);
          }
        }}
        onOpenGuide={() => {
          setActiveTab('cascade');
          setGuideStep(0);
        }}
        onReplayWelcome={() => setShowSplash(true)}
      />

      {/* Main Workspace */}
      <main className="relative z-10 flex-1 max-w-[1440px] w-full mx-auto px-4 lg:px-6 py-5">
        {activeTab === 'cascade' ? (
          <div className="flex flex-col lg:flex-row gap-5 items-start">
            {/* Left Control Deck */}
            <div className="w-full lg:w-[320px] xl:w-[340px] shrink-0">
              <EngineerInputPanel
                presets={presets}
                selectedPresetId={selectedPresetId}
                onSelectPreset={applyPreset}
                input={input}
                onChange={(updated) => {
                  setInput(updated);
                  setSelectedPresetId('custom');
                  setResult(computeLocalCascadePhysics(updated));
                }}
                onToggleSulfurSpike={handleToggleSulfurSpike}
                onResetPreset={handleResetPreset}
                highlightedZone={
                  activeGuideId === 'inputs' || activeGuideId === 'safety'
                    ? activeGuideId
                    : null
                }
              />
            </div>

            {/* Primary Viewport + KPI Strip */}
            <div className="flex-1 min-w-0 w-full space-y-5">
              <DigitalTwinCanvas
                input={input}
                result={result}
                factoryName={
                  selectedPresetId === 'custom'
                    ? 'Custom Plant Chimney'
                    : currentPresetMeta.name
                }
                highlighted={activeGuideId === 'simulator'}
              />

              <OutcomeKpiRow
                result={result}
                highlighted={activeGuideId === 'outcomes'}
              />
            </div>
          </div>
        ) : (
          <ThermalSchedulerTab
            schedule={thermalSchedule}
            loading={loadingThermal}
            furnaceSpikeActive={furnaceSpikeActive}
            onToggleFurnaceSpike={() => setFurnaceSpikeActive((prev) => !prev)}
          />
        )}
      </main>

      {/* Interactive Step-by-Step Operator Walkthrough */}
      <OperatorGuide
        stepIndex={guideStep}
        onNext={() =>
          setGuideStep((prev) =>
            prev !== null && prev < OPERATOR_GUIDE_STEPS.length - 1 ? prev + 1 : null
          )
        }
        onPrev={() =>
          setGuideStep((prev) => (prev !== null && prev > 0 ? prev - 1 : 0))
        }
        onClose={() => setGuideStep(null)}
      />
    </div>
  );
}

export default App;
