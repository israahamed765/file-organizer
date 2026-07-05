import type {
  ActionDefinition,
  FinalDecision,
  PermissionCheck,
  PossibleAction,
  RiskAssessment,
} from "@/types/decision";

export interface DecisionRuleResult {
  decision: FinalDecision;
  reasoning: string[];
}

export function evaluateDecision(
  risk: RiskAssessment,
  permission: PermissionCheck,
  confidence: number,
  confidenceThreshold: number = 90
): DecisionRuleResult {
  const reasoning: string[] = [];

  if (risk.score > 80) {
    reasoning.push(`Risk score ${risk.score} exceeds critical threshold (80)`);
    return { decision: "reject", reasoning };
  }

  if (permission.status === "denied") {
    reasoning.push("Permission check failed — user lacks required access");
    return { decision: "reject", reasoning };
  }

  if (permission.status === "need_approval") {
    reasoning.push("Action requires explicit approval due to permission or sensitivity");
    if (confidence < confidenceThreshold) {
      reasoning.push(`Confidence ${confidence}% below threshold ${confidenceThreshold}%`);
    }
    return { decision: "ask_confirmation", reasoning };
  }

  if (confidence < confidenceThreshold) {
    reasoning.push(
      `Confidence ${confidence}% is below auto-approve threshold of ${confidenceThreshold}%`
    );
    return { decision: "ask_confirmation", reasoning };
  }

  if (risk.score > 60 && confidence < 95) {
    reasoning.push(`High risk (${risk.score}) with confidence ${confidence}% — confirmation advised`);
    return { decision: "ask_confirmation", reasoning };
  }

  reasoning.push("All safety checks passed");
  reasoning.push(`Risk: ${risk.score}%, Confidence: ${confidence}%`);
  reasoning.push("Permission granted — auto-approving action");
  return { decision: "approve", reasoning };
}

export function generatePossibleActions(
  primaryAction: ActionDefinition,
  risk: RiskAssessment
): PossibleAction[] {
  const actions: PossibleAction[] = [
    {
      action: primaryAction,
      score: Math.max(0, 100 - risk.score),
      reasoning: "Primary action matching user intent",
    },
  ];

  if (risk.score > 50) {
    actions.push({
      action: {
        ...primaryAction,
        id: `${primaryAction.id}_sandbox`,
        name: `${primaryAction.name} (Sandbox)`,
        description: `Execute ${primaryAction.name} in isolated sandbox environment`,
        riskScore: Math.max(10, primaryAction.riskScore - 40),
      },
      score: 75,
      reasoning: "Safer alternative in sandboxed environment",
    });
  }

  actions.push({
    action: {
      id: "defer_action",
      name: "Defer Decision",
      description: "Postpone action and request additional context from user",
      category: "system",
      riskScore: 0,
      permissionRequired: [],
      estimatedCost: 0,
      priority: 10,
      executionTimeMs: 100,
      sensitive: false,
      requiresAdmin: false,
    },
    score: 90,
    reasoning: "Zero-risk option — gather more information before proceeding",
  });

  if (risk.score > 70) {
    actions.push({
      action: {
        id: "reject_action",
        name: "Reject Action",
        description: "Decline execution due to elevated risk profile",
        category: "system",
        riskScore: 0,
        permissionRequired: [],
        estimatedCost: 0,
        priority: 10,
        executionTimeMs: 50,
        sensitive: false,
        requiresAdmin: false,
      },
      score: 85,
      reasoning: "Recommended when risk outweighs potential benefit",
    });
  }

  return actions.sort((a, b) => b.score - a.score);
}

export function selectChosenAction(
  actions: PossibleAction[],
  decision: FinalDecision
): PossibleAction | null {
  if (decision === "reject") {
    return actions.find((a) => a.action.id === "reject_action") ?? actions[actions.length - 1];
  }
  if (decision === "ask_confirmation") {
    return actions.find((a) => a.action.id === "defer_action") ?? actions[0];
  }
  return actions.find((a) => a.action.id !== "defer_action" && a.action.id !== "reject_action") ?? actions[0];
}

export function generateLearningResult(
  decision: FinalDecision,
  executionSuccess: boolean
): string {
  if (decision === "reject") {
    return "Stored rejection pattern. Future similar requests will trigger earlier risk flags.";
  }
  if (decision === "ask_confirmation") {
    return "Logged confirmation requirement. Confidence model updated with ambiguity signal.";
  }
  if (executionSuccess) {
    return "Success pattern reinforced. Historical success rate incremented for this action category.";
  }
  return "Failure logged. Risk assessment weights adjusted for similar future requests.";
}
