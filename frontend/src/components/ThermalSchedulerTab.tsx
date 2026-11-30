import React from 'react';
import { ThermalScheduleResult } from '../types';
import {
  ResponsiveContainer,
  ComposedChart,
  Bar,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
} from 'recharts';
import { Flame, ShieldAlert, RefreshCw } from 'lucide-react';

interface ThermalSchedulerTabProps {
  schedule: ThermalScheduleResult | null;
  loading: boolean;
  furnaceSpikeActive: boolean;
  onToggleFurnaceSpike: () => void;
}

export const ThermalSchedulerTab: React.FC<ThermalSchedulerTabProps> = ({
  schedule,
  loading,
  furnaceSpikeActive,
  onToggleFurnaceSpike,
}) => {
  if (loading || !schedule) {
    return (
      <div className="bg-[#141C18]/92 rounded-xl border border-[#25322A] p-12 text-center">
        <RefreshCw className="w-5 h-5 text-[#10B981] animate-spin mx-auto mb-2.5" />
        <p className="text-sm font-medium text-[#EEF4F0]">
          Loading 24-hour local temperature forecast...
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {/* Clean Header Bar */}
      <div className="bg-[#141C18]/92 backdrop-blur-sm rounded-xl border border-[#25322A] p-5 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-lg font-semibold text-[#F1F6F2]">
            24-Hour Smart Power Schedule
          </h1>
          <div className="flex flex-wrap items-center gap-2 mt-1 text-xs text-[#8FA396]">
            <span className="font-medium text-[#DCE7E0]">{schedule.locationName}</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono-tech">
              {schedule.lat.toFixed(2)}°N, {schedule.lon.toFixed(2)}°E
            </span>
            <span aria-hidden="true">·</span>
            <span>
              {schedule.weatherSource === 'open-meteo-live'
                ? 'Live Open-Meteo Weather'
                : 'Regional Diurnal Weather'}
            </span>
          </div>
        </div>

        <button
          type="button"
          onClick={onToggleFurnaceSpike}
          className={`px-4 py-2.5 rounded-lg text-xs font-semibold inline-flex items-center gap-2 transition-colors cursor-pointer whitespace-nowrap ${
            furnaceSpikeActive
              ? 'bg-red-600 hover:bg-red-500 text-white'
              : 'bg-amber-500/15 hover:bg-amber-500/25 text-amber-300 border border-amber-500/35'
          }`}
        >
          <Flame className="w-3.5 h-3.5" />
          <span>
            {furnaceSpikeActive
              ? 'Clear 180°C Furnace Spike'
              : 'Test 180°C Furnace Spike'}
          </span>
        </button>
      </div>

      {/* Actionable Spike Alert */}
      {furnaceSpikeActive && (
        <div className="bg-red-950/70 border border-red-500/45 rounded-xl px-5 py-4 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <ShieldAlert className="w-5 h-5 text-red-400 shrink-0 mt-0.5" />
            <div>
              <div className="text-sm font-semibold text-red-100">
                180°C Furnace Spike Detected at 14:00 (165°C at 15:00)
              </div>
              <p className="text-xs text-red-200/85 mt-0.5">
                Cooling fans boosted to 100% RPM and inlet bypass modulated so capture beds stay safely ≤ 75°C.
              </p>
            </div>
          </div>
          <span className="font-mono-tech text-xs font-semibold text-red-300">
            Fan Speed: 100% RPM
          </span>
        </div>
      )}

      {/* 3-Column Summary Strip */}
      <div className="bg-[#141C18]/92 backdrop-blur-sm rounded-xl border border-[#25322A] grid grid-cols-1 md:grid-cols-3 divide-y md:divide-y-0 md:divide-x divide-[#243129]">
        <div className="p-5">
          <div className="text-xs font-medium text-[#8FA396]">Fixed Timer (24h)</div>
          <div className="mt-1 font-mono-tech text-2xl font-semibold text-[#C6D5CB]">
            {schedule.totalFixedKwh24h.toLocaleString()} <span className="text-xs text-[#7E9486]">kWh</span>
          </div>
          <div className="mt-1.5 text-xs text-[#8FA396]">
            Heats at fixed hours even during peak afternoon heat
          </div>
        </div>

        <div className="p-5">
          <div className="text-xs font-medium text-[#8FA396]">AI Smart Schedule (24h)</div>
          <div className="mt-1 font-mono-tech text-2xl font-semibold text-[#F1F6F2]">
            {schedule.totalAiSmartKwh24h.toLocaleString()} <span className="text-xs text-[#7E9486]">kWh</span>
          </div>
          <div className="mt-1.5 text-xs text-[#8FA396]">
            Scores every hour dynamically using live weather &amp; furnace waste heat
          </div>
        </div>

        <div className="p-5">
          <div className="text-xs font-medium text-[#8FA396]">Daily Power Saved</div>
          <div className="mt-1 flex items-baseline gap-2">
            <span className="font-mono-tech text-2xl font-semibold text-[#34D399]">
              {schedule.electricitySavedPercent}%
            </span>
            <span className="font-mono-tech text-xs font-medium text-[#34D399]">
              · ₹{schedule.dailyCostSavedInr.toLocaleString()} / day
            </span>
          </div>
          <div className="mt-1.5 text-xs text-[#8FA396]">
            Automatic weather-based cooling &amp; heating control
          </div>
        </div>
      </div>

      {/* 24-Hour Power & Temperature Chart */}
      <div className="bg-[#141C18]/92 backdrop-blur-sm rounded-xl border border-[#25322A] p-5">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
          <div>
            <h2 className="text-sm font-semibold text-[#F1F6F2]">
              Hourly Electricity Use vs Outside Temperature
            </h2>
            <p className="text-xs text-[#8FA396] mt-0.5">
              Hover any hour to compare Fixed Timer power against AI Smart Schedule.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-4 text-xs text-[#B6C7BC]">
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-sm bg-[#4A5D52]" />
              Fixed Timer (kWh)
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-sm bg-[#10B981]" />
              AI Smart (kWh)
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-3 h-0.5 bg-[#F59E0B]" />
              Outside Temp (°C)
            </span>
          </div>
        </div>

        <div className="h-[340px] w-full">
          <ResponsiveContainer width="100%" height="100%">
            <ComposedChart
              data={schedule.hourlyData}
              margin={{ top: 8, right: 16, left: 0, bottom: 4 }}
            >
              <CartesianGrid strokeDasharray="3 3" stroke="#243129" vertical={false} />
              <XAxis
                dataKey="hourLabel"
                tick={{ fontSize: 11, fill: '#94A89B' }}
                axisLine={{ stroke: '#2B3A31' }}
                tickLine={false}
                interval={1}
              />
              <YAxis
                yAxisId="left"
                tick={{ fontSize: 11, fill: '#94A89B' }}
                axisLine={false}
                tickLine={false}
              />
              <YAxis
                yAxisId="right"
                orientation="right"
                domain={[15, 48]}
                tick={{ fontSize: 11, fill: '#F59E0B' }}
                axisLine={false}
                tickLine={false}
                unit="°C"
              />
              <Tooltip
                contentStyle={{
                  backgroundColor: '#0D1310',
                  borderColor: '#2E3E34',
                  borderRadius: '8px',
                  fontSize: '12px',
                  color: '#F2F6F3',
                }}
                itemStyle={{ color: '#F2F6F3' }}
                labelStyle={{ color: '#9CB0A2', marginBottom: '4px' }}
              />
              <Bar
                yAxisId="left"
                dataKey="fixedTimerKwh"
                name="Fixed Timer (kWh)"
                fill="#4A5D52"
                radius={[3, 3, 0, 0]}
              />
              <Bar
                yAxisId="left"
                dataKey="aiSmartSchedulerKwh"
                name="AI Smart (kWh)"
                fill="#10B981"
                radius={[3, 3, 0, 0]}
              />
              <Line
                yAxisId="right"
                type="monotone"
                dataKey="ambientTempC"
                name="Outside Temp (°C)"
                stroke="#F59E0B"
                strokeWidth={2.2}
                dot={{ r: 2.5, fill: '#F59E0B' }}
              />
            </ComposedChart>
          </ResponsiveContainer>
        </div>
      </div>
    </div>
  );
};
