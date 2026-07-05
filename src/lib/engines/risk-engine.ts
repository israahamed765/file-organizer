import type { RiskAssessment, RiskLevel } from "@/types/decision";
import type { ActionDefinition } from "@/types/decision";

function scoreToLevel(score: number): RiskLevel {
  if (score >= 80) return "critical";
  if (score >= 60) return "high";
  if (score >= 35) return "medium";
  return "low";
}

export function assessRisk(
  action: ActionDefinition,
  request: string
): RiskAssessment {
  let score = action.riskScore;
  const factors: string[] = [];

  if (request.toLowerCase().includes("all")) {
    score += 10;
    factors.push("Bulk operation scope increases blast radius");
  }
  if (request.toLowerCase().includes("production")) {
    score += 15;
    factors.push("Production environment — no rollback sandbox");
  }
  if (action.sensitive) {
    factors.push("Action classified as sensitive data operation");
  }
  if (action.requiresAdmin) {
    factors.push("Requires elevated admin privileges");
  }
  if (request.match(/\$\d{4,}/)) {
    score += 12;
    factors.push("High-value financial transaction detected");
  }

  score = Math.min(100, score);
  const level = scoreToLevel(score);

  const explanations: Record<RiskLevel, string> = {
    low: "Minimal impact scope. Reversible action with low collateral risk.",
    medium: "Moderate impact possible. Standard safeguards apply.",
    high: "Significant impact potential. Enhanced verification recommended.",
    critical: "Irreversible or high-blast-radius action. Maximum scrutiny required.",
  };

  if (factors.length === 0) {
    factors.push(`Base risk score for ${action.category} operations`);
  }

  return {
    level,
    score,
    explanation: explanations[level],
    factors,
  };
}

export function getRiskLevelLabel(level: RiskLevel): string {
  return level.charAt(0).toUpperCase() + level.slice(1);
}
