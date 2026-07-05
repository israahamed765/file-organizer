import type { ConfidenceFactors } from "@/types/decision";
import { clamp } from "@/lib/utils";

export function calculateConfidenceFactors(
  request: string,
  intent: string,
  riskScore: number,
  memoryRelevance: number
): ConfidenceFactors {
  const wordCount = request.split(/\s+/).length;
  const intentClarity = clamp(
    intent !== "general_request" ? 85 + wordCount * 2 : 55 + wordCount * 3,
    0,
    100
  );

  const hasSpecifics =
    request.includes("@") ||
    request.includes("$") ||
    request.match(/\d+/) !== null ||
    request.includes("tomorrow");
  const availableContext = clamp(hasSpecifics ? 88 : 65, 0, 100);

  const memoryMatch = clamp(memoryRelevance * 100, 0, 100);

  const riskLevel = clamp(100 - riskScore, 0, 100);

  const historicalRates: Record<string, number> = {
    destructive_operation: 45,
    communication: 92,
    financial_transaction: 78,
    scheduling: 96,
    system_navigation: 94,
    content_creation: 89,
    deployment: 72,
    data_access: 81,
    general_request: 70,
  };
  const historicalSuccess = historicalRates[intent] ?? 70;

  return {
    intentClarity: Math.round(intentClarity),
    availableContext: Math.round(availableContext),
    memoryMatch: Math.round(memoryMatch),
    riskLevel: Math.round(riskLevel),
    historicalSuccess: Math.round(historicalSuccess),
  };
}

export function calculateOverallConfidence(factors: ConfidenceFactors): number {
  const weights = {
    intentClarity: 0.25,
    availableContext: 0.2,
    memoryMatch: 0.15,
    riskLevel: 0.2,
    historicalSuccess: 0.2,
  };

  const score =
    factors.intentClarity * weights.intentClarity +
    factors.availableContext * weights.availableContext +
    factors.memoryMatch * weights.memoryMatch +
    factors.riskLevel * weights.riskLevel +
    factors.historicalSuccess * weights.historicalSuccess;

  return Math.round(clamp(score, 0, 100));
}
