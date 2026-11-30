import React, { useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { ArrowRight, PlayCircle } from 'lucide-react';

interface WelcomeSplashProps {
  visible: boolean;
  onStartGuided: () => void;
  onEnterDirectly: () => void;
}

const HERO_IMAGE_PATH = '/src/assets/images/hero_carbon_capture_plant_1795894680325.jpg';

export const WelcomeSplash: React.FC<WelcomeSplashProps> = ({
  visible,
  onStartGuided,
  onEnterDirectly,
}) => {
  const [imgError, setImgError] = useState(false);

  return (
    <AnimatePresence>
      {visible && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0, transition: { duration: 0.4, ease: [0.16, 1, 0.3, 1] } }}
          className="fixed inset-0 z-50 bg-[#1A201C] text-[#F2F5F1] flex items-center justify-center overflow-y-auto"
          role="dialog"
          aria-modal="true"
          aria-labelledby="splash-headline"
        >
          {/* Photorealistic Industrial Skid Backdrop (warm dusty grading) */}
          <div className="absolute inset-0 overflow-hidden">
            {!imgError ? (
              <img
                src={HERO_IMAGE_PATH}
                alt="Modular two-container TORQ carbon and sulfur capture plant installed beside factory chimneys"
                referrerPolicy="no-referrer"
                onError={() => setImgError(true)}
                className="w-full h-full object-cover object-center scale-[1.02] sepia-[0.22] saturate-[0.76] brightness-[0.94] contrast-[0.98]"
              />
            ) : (
              <div className="w-full h-full bg-gradient-to-br from-[#1F2621] via-[#262E28] to-[#171C19]" />
            )}
            {/* Warm dusty olive-mineral contrast scrim (zero blue cast) */}
            <div className="absolute inset-0 bg-gradient-to-r from-[#161B17]/95 via-[#1C231E]/82 to-[#272E28]/32" />
            <div className="absolute inset-0 bg-gradient-to-t from-[#181E1A]/90 via-transparent to-[#202621]/35" />
          </div>

          {/* Foreground Guided Welcome Content */}
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -12 }}
            transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
            className="relative z-10 max-w-6xl w-full mx-auto px-6 sm:px-10 py-12"
          >
            <div className="max-w-xl">
              {/* Quiet unboxed brand kicker */}
              <div className="flex items-center gap-2.5 text-xs font-medium text-[#C8D3CA] tracking-wide mb-5">
                <img src="/torq-logo.png" alt="TORQ" className="h-5 w-auto object-contain" />
                <span aria-hidden="true">·</span>
                <span>Modular Carbon &amp; Sulfur Capture Console</span>
              </div>

              {/* Clean, direct headline */}
              <h1
                id="splash-headline"
                className="font-display text-3xl sm:text-5xl font-bold tracking-tight text-[#F6F8F5] leading-[1.12] mb-4"
              >
                Enter your chimney readings. Watch your plant clean smoke live.
              </h1>

              <p className="text-base text-[#CFD8D0] leading-relaxed mb-8">
                Built for plant operators and managers. Test your flue gas in seconds to check safety, carbon output, and annual savings.
              </p>

              {/* 3-Step Visual Operator Flow */}
              <div className="space-y-4 mb-10 border-t border-[#D6E0D7]/18 pt-6">
                <div className="flex items-baseline gap-4">
                  <span className="font-mono-tech text-xs font-semibold text-[#86C79F] shrink-0">
                    01
                  </span>
                  <div>
                    <span className="text-sm font-semibold text-[#F5F8F5]">
                      Select your factory or adjust sliders
                    </span>
                    <span className="text-sm text-[#C8D3CA]">
                      {' '}— CO₂ %, Sulfur ppm, exhaust heat, and gas flow.
                    </span>
                  </div>
                </div>

                <div className="flex items-baseline gap-4">
                  <span className="font-mono-tech text-xs font-semibold text-[#86C79F] shrink-0">
                    02
                  </span>
                  <div>
                    <span className="text-sm font-semibold text-[#F5F8F5]">
                      Inspect the live 2-container flow
                    </span>
                    <span className="text-sm text-[#C8D3CA]">
                      {' '}— see dust removal, sulfur protection, and CO₂ capture step by step.
                    </span>
                  </div>
                </div>

                <div className="flex items-baseline gap-4">
                  <span className="font-mono-tech text-xs font-semibold text-[#86C79F] shrink-0">
                    03
                  </span>
                  <div>
                    <span className="text-sm font-semibold text-[#F5F8F5]">
                      Review profit, payback &amp; 24-hr power savings
                    </span>
                    <span className="text-sm text-[#C8D3CA]">
                      {' '}— calculated instantly using live local weather.
                    </span>
                  </div>
                </div>
              </div>

              {/* Primary + Secondary Actions — High-Contrast & Instantly Visible */}
              <div className="flex flex-wrap items-center gap-4">
                <button
                  type="button"
                  onClick={onStartGuided}
                  className="inline-flex items-center gap-2.5 px-6 py-3.5 rounded-lg bg-[#10B981] hover:bg-[#34D399] text-[#052419] text-sm font-bold shadow-[0_10px_30px_rgba(16,185,129,0.42)] transition-all cursor-pointer whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-300"
                >
                  <PlayCircle className="w-4 h-4 stroke-[2.25]" />
                  <span>Start Guided Walkthrough</span>
                </button>

                <button
                  type="button"
                  onClick={onEnterDirectly}
                  className="inline-flex items-center gap-2 px-6 py-3.5 rounded-lg bg-[#F2F6F3] hover:bg-white text-[#101914] text-sm font-semibold shadow-[0_8px_24px_rgba(0,0,0,0.42)] transition-all cursor-pointer whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
                >
                  <span>Go to Simulator</span>
                  <ArrowRight className="w-4 h-4 stroke-[2.25]" />
                </button>
              </div>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
