"use client";

import {
  RadarChart,
  PolarGrid,
  PolarAngleAxis,
  Radar,
  ResponsiveContainer,
} from "recharts";
import type { ConfidenceFactors } from "@/types/decision";

interface ConfidenceRadarProps {
  factors: ConfidenceFactors;
  className?: string;
}

export function ConfidenceRadar({ factors, className }: ConfidenceRadarProps) {
  const data = [
    { factor: "Intent", value: factors.intentClarity },
    { factor: "Context", value: factors.availableContext },
    { factor: "Memory", value: factors.memoryMatch },
    { factor: "Risk", value: factors.riskLevel },
    { factor: "History", value: factors.historicalSuccess },
  ];

  return (
    <div className={className}>
      <ResponsiveContainer width="100%" height={220}>
        <RadarChart data={data}>
          <PolarGrid stroke="rgba(99,102,241,0.2)" />
          <PolarAngleAxis
            dataKey="factor"
            tick={{ fill: "hsl(215 20% 55%)", fontSize: 11 }}
          />
          <Radar
            name="Confidence Factors"
            dataKey="value"
            stroke="#818cf8"
            fill="#6366f1"
            fillOpacity={0.3}
            strokeWidth={2}
          />
        </RadarChart>
      </ResponsiveContainer>
    </div>
  );
}
