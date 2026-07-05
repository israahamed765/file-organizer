"use client";

import { useMemo } from "react";
import { useDecision } from "@/context/DecisionContext";
import type { AnalyticsData, RiskLevel } from "@/types/decision";

export function useAnalytics(): AnalyticsData {
  const { history } = useDecision();

  return useMemo(() => {
    const approved = history.filter((d) => d.finalDecision === "approve").length;
    const rejected = history.filter((d) => d.finalDecision === "reject").length;
    const confirmation = history.filter((d) => d.finalDecision === "ask_confirmation").length;

    const avgConfidence =
      history.length > 0
        ? Math.round(history.reduce((s, d) => s + d.confidence, 0) / history.length)
        : 0;

    const avgRisk =
      history.length > 0
        ? Math.round(history.reduce((s, d) => s + d.risk.score, 0) / history.length)
        : 0;

    const dayMap = new Map<string, { count: number; approved: number; rejected: number }>();
    history.forEach((d) => {
      const date = d.timestamp.split("T")[0];
      const existing = dayMap.get(date) ?? { count: 0, approved: 0, rejected: 0 };
      existing.count++;
      if (d.finalDecision === "approve") existing.approved++;
      if (d.finalDecision === "reject") existing.rejected++;
      dayMap.set(date, existing);
    });

    const decisionsByDay = Array.from(dayMap.entries())
      .map(([date, data]) => ({ date, ...data }))
      .sort((a, b) => a.date.localeCompare(b.date))
      .slice(-7);

    const riskLevels: RiskLevel[] = ["low", "medium", "high", "critical"];
    const riskDistribution = riskLevels.map((level) => ({
      level,
      count: history.filter((d) => d.risk.level === level).length,
    }));

    const categoryMap = new Map<string, number>();
    history.forEach((d) => {
      const cat = d.chosenAction?.action.category ?? "unknown";
      categoryMap.set(cat, (categoryMap.get(cat) ?? 0) + 1);
    });
    const categoryBreakdown = Array.from(categoryMap.entries()).map(([category, count]) => ({
      category,
      count,
    }));

    return {
      totalDecisions: history.length,
      approvedCount: approved,
      rejectedCount: rejected,
      confirmationCount: confirmation,
      averageConfidence: avgConfidence,
      averageRisk: avgRisk,
      decisionsByDay,
      riskDistribution,
      categoryBreakdown,
    };
  }, [history]);
}
