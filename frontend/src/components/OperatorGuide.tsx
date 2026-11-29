import React from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { ChevronLeft, ChevronRight, X, Compass } from 'lucide-react';

export interface GuideStep {
  id: 'inputs' | 'simulator' | 'safety' | 'outcomes';
  title: string;
  instruction: string;
  actionHint?: string;
}

export const OPERATOR_GUIDE_STEPS: GuideStep[] = [
  {
    id: 'inputs',
    title: '1. Enter Your Chimney Data',
    instruction:
      'Pick a factory preset or move the sliders to match your plant CO₂, sulfur, temperature, and flow rate.',
    actionHint: 'Every change updates the plant simulation in real time.',
  },
  {
    id: 'simulator',
    title: '2. Follow the Live Gas Path',
    instruction:
      'Watch smoke move left to right: Unit 1 traps ash and sulfur, while Unit 2 captures pure CO₂. Click any unit on screen to inspect its readings.',
    actionHint: 'Use Pause anytime to examine a specific stage.',
  },
  {
    id: 'safety',
    title: '3. Test High-Sulfur Safety',
    instruction:
      'If sulfur rises above 600 ppm, the AI Safety Valve automatically turns red and diverts gas to the Backup Tank so Unit 2 stays protected.',
    actionHint: 'Try clicking "Test Sulfur Spike (720 ppm)" on the left.',
  },
  {
    id: 'outcomes',
    title: '4. Check Profit & 24-Hr Power',
    instruction:
      'See annual profit, payback period, and energy savings below. Open "Power Scheduler" in the top bar to optimize daily electricity with live weather.',
  },
];

interface OperatorGuideProps {
  stepIndex: number | null;
  onNext: () => void;
  onPrev: () => void;
  onClose: () => void;
}

export const OperatorGuide: React.FC<OperatorGuideProps> = ({
  stepIndex,
  onNext,
  onPrev,
  onClose,
}) => {
  const isActive =
    stepIndex !== null && stepIndex >= 0 && stepIndex < OPERATOR_GUIDE_STEPS.length;
  const current = isActive ? OPERATOR_GUIDE_STEPS[stepIndex] : null;
  const isLast = stepIndex === OPERATOR_GUIDE_STEPS.length - 1;

  return (
    <AnimatePresence>
      {isActive && current && (
        <motion.aside
          initial={{ opacity: 0, y: 16, scale: 0.98 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: 12, scale: 0.98 }}
          transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
          aria-label="Operator Walkthrough Guide"
          className="fixed bottom-6 right-6 z-40 w-[356px] max-w-[calc(100vw-2.5rem)] bg-[#FAFBF9] text-[#142019] rounded-xl border-2 border-[#1B5E43] shadow-[0_24px_60px_rgba(8,14,11,0.52),0_0_0_4px_rgba(250,251,249,0.22)] overflow-hidden"
        >
          {/* High-contrast top header bar so card stands out clearly over dark simulator */}
          <div className="bg-[#1B5E43] text-white px-5 py-3 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Compass className="w-4 h-4 text-[#B7EED6]" />
              <span className="font-mono-tech text-xs font-semibold tracking-wide">
                Operator Guide · Step {(stepIndex ?? 0) + 1} of {OPERATOR_GUIDE_STEPS.length}
              </span>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close guide"
              className="p-1 rounded text-white/80 hover:text-white hover:bg-white/15 transition-colors cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Progress track */}
          <div className="h-1 w-full bg-[#DCE6DF]">
            <div
              className="h-full bg-[#15803D] transition-all duration-200"
              style={{
                width: `${(((stepIndex ?? 0) + 1) / OPERATOR_GUIDE_STEPS.length) * 100}%`,
              }}
            />
          </div>

          <div className="p-5">
            <h3 className="text-base font-bold text-[#111D16] mb-1.5">
              {current.title}
            </h3>
            <p className="text-sm text-[#314138] leading-relaxed">
              {current.instruction}
            </p>
            {current.actionHint && (
              <p className="text-xs font-medium text-[#1B5E43] mt-3 pt-2.5 border-t border-[#E1EAE3]">
                {current.actionHint}
              </p>
            )}

            {/* Controls */}
            <div className="flex items-center justify-between mt-5 pt-3.5 border-t border-[#DCE6DF]">
              <button
                type="button"
                onClick={onPrev}
                disabled={stepIndex === 0}
                className="inline-flex items-center gap-1 text-xs font-semibold text-[#3B4C42] hover:text-[#111D16] disabled:opacity-35 disabled:cursor-not-allowed cursor-pointer px-2.5 py-1.5 rounded-md hover:bg-[#EBF2EC] transition-colors"
              >
                <ChevronLeft className="w-3.5 h-3.5" />
                <span>Back</span>
              </button>

              <button
                type="button"
                onClick={isLast ? onClose : onNext}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#1B5E43] hover:bg-[#144A34] text-white text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shadow-sm"
              >
                <span>{isLast ? 'Finish Guide' : 'Next Step'}</span>
                {!isLast && <ChevronRight className="w-3.5 h-3.5" />}
              </button>
            </div>
          </div>
        </motion.aside>
      )}
    </AnimatePresence>
  );
};
