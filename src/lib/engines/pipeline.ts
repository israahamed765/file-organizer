import type { PipelineStep, PipelineStepId } from "@/types/decision";

export const PIPELINE_STEPS: Omit<PipelineStep, "status">[] = [
  { id: "intent_detection", label: "Intent Detection", description: "Parsing user request to identify primary intent" },
  { id: "context_analysis", label: "Context Analysis", description: "Evaluating environmental and situational context" },
  { id: "memory_retrieval", label: "Memory Retrieval", description: "Searching short-term, long-term, and semantic memory stores" },
  { id: "goal_analysis", label: "Goal Analysis", description: "Determining optimal outcome aligned with user objective" },
  { id: "risk_assessment", label: "Risk Assessment", description: "Computing risk score and impact factors" },
  { id: "generate_actions", label: "Generate Actions", description: "Building ranked list of possible actions" },
  { id: "permission_check", label: "Permission Check", description: "Validating user role and access permissions" },
  { id: "safety_validation", label: "Safety Validation", description: "Running safety guardrails and policy checks" },
  { id: "confidence_score", label: "Confidence Score", description: "Calculating multi-factor confidence rating" },
  { id: "final_decision", label: "Final Decision", description: "Applying decision rules to reach verdict" },
  { id: "execute_action", label: "Execute Action", description: "Carrying out approved action" },
  { id: "monitor_result", label: "Monitor Result", description: "Observing execution outcome and side effects" },
  { id: "store_memory", label: "Store Memory", description: "Persisting decision outcome to memory systems" },
];

export const STEP_DURATIONS: Record<PipelineStepId, number> = {
  intent_detection: 600,
  context_analysis: 500,
  memory_retrieval: 800,
  goal_analysis: 450,
  risk_assessment: 700,
  generate_actions: 550,
  permission_check: 400,
  safety_validation: 650,
  confidence_score: 500,
  final_decision: 350,
  execute_action: 1200,
  monitor_result: 600,
  store_memory: 400,
};

export const STEP_MESSAGES: Record<PipelineStepId, string[]> = {
  intent_detection: ["Tokenizing request...", "Classifying intent...", "Intent identified"],
  context_analysis: ["Loading session context...", "Analyzing scope...", "Context mapped"],
  memory_retrieval: ["Querying memory stores...", "Ranking relevance...", "Memories retrieved"],
  goal_analysis: ["Decomposing objective...", "Aligning with policies...", "Goal defined"],
  risk_assessment: ["Scanning risk vectors...", "Computing impact score...", "Risk assessed"],
  generate_actions: ["Generating action candidates...", "Scoring alternatives...", "Actions ranked"],
  permission_check: ["Checking user role...", "Validating permissions...", "Permission evaluated"],
  safety_validation: ["Running safety rules...", "Policy compliance check...", "Safety validated"],
  confidence_score: ["Computing factors...", "Weighting signals...", "Confidence calculated"],
  final_decision: ["Applying decision rules...", "Evaluating thresholds...", "Decision reached"],
  execute_action: ["Initializing execution...", "Running action...", "Execution complete"],
  monitor_result: ["Monitoring output...", "Checking side effects...", "Result verified"],
  store_memory: ["Writing to memory...", "Updating indices...", "Memory stored"],
};

export function createInitialPipeline(): PipelineStep[] {
  return PIPELINE_STEPS.map((step) => ({ ...step, status: "pending" as const }));
}
