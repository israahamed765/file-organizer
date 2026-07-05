export type RiskLevel = "low" | "medium" | "high" | "critical";

export type PermissionStatus = "allowed" | "need_approval" | "denied";

export type FinalDecision = "approve" | "reject" | "ask_confirmation" | "pending";

export type ExecutionStatus = "idle" | "running" | "success" | "failed" | "cancelled";

export type PipelineStepId =
  | "intent_detection"
  | "context_analysis"
  | "memory_retrieval"
  | "goal_analysis"
  | "risk_assessment"
  | "generate_actions"
  | "permission_check"
  | "safety_validation"
  | "confidence_score"
  | "final_decision"
  | "execute_action"
  | "monitor_result"
  | "store_memory";

export interface PipelineStep {
  id: PipelineStepId;
  label: string;
  description: string;
  status: "pending" | "running" | "completed" | "error";
  duration?: number;
  output?: string;
}

export interface ActionDefinition {
  id: string;
  name: string;
  description: string;
  category: string;
  riskScore: number;
  permissionRequired: string[];
  estimatedCost: number;
  priority: number;
  executionTimeMs: number;
  sensitive: boolean;
  requiresAdmin: boolean;
}

export interface PossibleAction {
  action: ActionDefinition;
  score: number;
  reasoning: string;
}

export interface MemoryItem {
  id: string;
  type: "short_term" | "long_term" | "semantic" | "working";
  content: string;
  relevance: number;
  timestamp: string;
  tags: string[];
}

export interface ConfidenceFactors {
  intentClarity: number;
  availableContext: number;
  memoryMatch: number;
  riskLevel: number;
  historicalSuccess: number;
}

export interface RiskAssessment {
  level: RiskLevel;
  score: number;
  explanation: string;
  factors: string[];
}

export interface PermissionCheck {
  status: PermissionStatus;
  userRole: string;
  requiredPermissions: string[];
  grantedPermissions: string[];
  sensitiveAction: boolean;
  adminApprovalRequired: boolean;
  explanation: string;
}

export interface DecisionLog {
  id: string;
  timestamp: string;
  request: string;
  intent: string;
  goal: string;
  context: string;
  risk: RiskAssessment;
  permission: PermissionCheck;
  confidence: number;
  confidenceFactors: ConfidenceFactors;
  possibleActions: PossibleAction[];
  chosenAction: PossibleAction | null;
  finalDecision: FinalDecision;
  executionStatus: ExecutionStatus;
  learningResult: string;
  pipelineSteps: PipelineStep[];
  memories: MemoryItem[];
}

export interface UserSettings {
  userRole: string;
  permissions: string[];
  confidenceThreshold: number;
  riskTolerance: number;
  autoApproveLowRisk: boolean;
  notificationsEnabled: boolean;
}

export interface AnalyticsData {
  totalDecisions: number;
  approvedCount: number;
  rejectedCount: number;
  confirmationCount: number;
  averageConfidence: number;
  averageRisk: number;
  decisionsByDay: { date: string; count: number; approved: number; rejected: number }[];
  riskDistribution: { level: RiskLevel; count: number }[];
  categoryBreakdown: { category: string; count: number }[];
}
