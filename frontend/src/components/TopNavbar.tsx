import React from 'react';
import { HelpCircle } from 'lucide-react';

interface TopNavbarProps {
  activeTab: 'cascade' | 'thermal';
  onTabChange: (tab: 'cascade' | 'thermal') => void;
  onOpenGuide: () => void;
  onReplayWelcome: () => void;
}

export const TopNavbar: React.FC<TopNavbarProps> = ({
  activeTab,
  onTabChange,
  onOpenGuide,
  onReplayWelcome,
}) => {
  return (
    <header className="sticky top-0 z-30 h-14 bg-[#111814]/92 backdrop-blur-md border-b border-[#25322A] px-4 lg:px-6 flex items-center justify-between gap-8">
      {/* Zone 1: Single-line Brand Logo */}
      <button
        type="button"
        onClick={onReplayWelcome}
        className="flex items-center gap-2.5 text-left whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#10B981] rounded"
        title="View Welcome Screen"
      >
        <img
          src="/torq-logo.png"
          alt="TORQ"
          className="h-7 w-auto object-contain"
        />
      </button>

      {/* Zone 2: Concise single-line navigation links */}
      <nav aria-label="Primary sections" className="flex items-center gap-6">
        <button
          type="button"
          onClick={onReplayWelcome}
          className="relative py-4 text-sm font-medium text-[#8FA396] hover:text-[#F3F8F4] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <span>Home</span>
        </button>

        <button
          type="button"
          onClick={() => onTabChange('cascade')}
          className={`relative py-4 text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
            activeTab === 'cascade'
              ? 'text-[#F3F8F4]'
              : 'text-[#8FA396] hover:text-[#F3F8F4]'
          }`}
        >
          <span>Plant Simulator</span>
          {activeTab === 'cascade' && (
            <span className="absolute bottom-0 left-0 right-0 h-0.5 bg-[#10B981]" />
          )}
        </button>

        <button
          type="button"
          onClick={() => onTabChange('thermal')}
          className={`relative py-4 text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
            activeTab === 'thermal'
              ? 'text-[#F3F8F4]'
              : 'text-[#8FA396] hover:text-[#F3F8F4]'
          }`}
        >
          <span>Power Scheduler</span>
          {activeTab === 'thermal' && (
            <span className="absolute bottom-0 left-0 right-0 h-0.5 bg-[#10B981]" />
          )}
        </button>
      </nav>

      {/* Zone 3: Single Primary Action */}
      <div className="flex items-center shrink-0">
        <button
          type="button"
          onClick={onOpenGuide}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#E9F1EC] hover:bg-white text-[#0E1913] text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#10B981]"
        >
          <HelpCircle className="w-3.5 h-3.5" />
          <span>Operator Guide</span>
        </button>
      </div>
    </header>
  );
};
