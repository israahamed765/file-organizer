import type { DecisionLog } from "@/types/decision";
import {
  matchActionFromRequest,
  detectIntent,
  analyzeGoal,
  analyzeContext,
} from "@/data/action-definitions";
import { retrieveMemories } from "@/data/mock-memories";
import { assessRisk } from "@/lib/engines/risk-engine";
import { checkPermissions } from "@/lib/engines/permission-engine";
import {
  calculateConfidenceFactors,
  calculateOverallConfidence,
} from "@/lib/engines/confidence-engine";
import {
  evaluateDecision,
  generatePossibleActions,
  selectChosenAction,
  generateLearningResult,
} from "@/lib/engines/decision-engine";
import {
  createInitialPipeline,
  STEP_DURATIONS,
  STEP_MESSAGES,
} from "@/lib/engines/pipeline";
import { generateId, delay } from "@/lib/utils";
import type { PipelineStepId } from "@/types/decision";
import type { UserSettings } from "@/types/decision";

export interface PipelineProgress {
  stepIndex: number;
  stepId: PipelineStepId;
  message: string;
  pipeline: ReturnType<typeof createInitialPipeline>;
}

export type ProgressCallback = (progress: PipelineProgress) => void;

export async function runDecisionPipeline(
  request: string,
  settings: UserSettings,
  onProgress?: ProgressCallback
): Promise<DecisionLog> {
  const pipeline = createInitialPipeline();
  const stepIds = pipeline.map((s) => s.id);
  let stepIndex = 0;

  const updateStep = async (id: PipelineStepId, messageIndex: number) => {
    const idx = stepIds.indexOf(id);
    pipeline[idx].status = "running";
    const messages = STEP_MESSAGES[id];
    const message = messages[Math.min(messageIndex, messages.length - 1)];
    onProgress?.({ stepIndex: idx, stepId: id, message, pipeline: [...pipeline] });
    await delay(STEP_DURATIONS[id] / (messages.length + 1));
  };

  const completeStep = (id: PipelineStepId, output: string) => {
    const idx = stepIds.indexOf(id);
    pipeline[idx].status = "completed";
    pipeline[idx].duration = STEP_DURATIONS[id];
    pipeline[idx].output = output;
  };

  // Intent Detection
  await updateStep("intent_detection", 0);
  await updateStep("intent_detection", 1);
  const intent = detectIntent(request);
  await updateStep("intent_detection", 2);
  completeStep("intent_detection", `Intent: ${intent}`);

  // Context Analysis
  await updateStep("context_analysis", 0);
  const context = analyzeContext(request);
  await updateStep("context_analysis", 1);
  completeStep("context_analysis", context);

  // Memory Retrieval
  await updateStep("memory_retrieval", 0);
  const memories = retrieveMemories(request);
  const avgRelevance = memories.reduce((s, m) => s + m.relevance, 0) / memories.length;
  await updateStep("memory_retrieval", 1);
  completeStep("memory_retrieval", `${memories.length} memories retrieved`);

  // Goal Analysis
  await updateStep("goal_analysis", 0);
  const goal = analyzeGoal(request, intent);
  completeStep("goal_analysis", goal);

  // Risk Assessment
  const action = matchActionFromRequest(request);
  await updateStep("risk_assessment", 0);
  const risk = assessRisk(action, request);
  await updateStep("risk_assessment", 1);
  completeStep("risk_assessment", `Risk: ${risk.level} (${risk.score})`);

  // Generate Actions
  await updateStep("generate_actions", 0);
  const possibleActions = generatePossibleActions(action, risk);
  completeStep("generate_actions", `${possibleActions.length} actions generated`);

  // Permission Check
  await updateStep("permission_check", 0);
  const permission = checkPermissions(action, settings.userRole, settings.permissions);
  completeStep("permission_check", permission.status);

  // Safety Validation
  await updateStep("safety_validation", 0);
  const safetyPassed = risk.score <= 80 && permission.status !== "denied";
  await updateStep("safety_validation", 1);
  completeStep("safety_validation", safetyPassed ? "All safety checks passed" : "Safety concerns flagged");

  // Confidence Score
  await updateStep("confidence_score", 0);
  const confidenceFactors = calculateConfidenceFactors(request, intent, risk.score, avgRelevance);
  const confidence = calculateOverallConfidence(confidenceFactors);
  completeStep("confidence_score", `Confidence: ${confidence}%`);

  // Final Decision
  await updateStep("final_decision", 0);
  const { decision: finalDecision, reasoning } = evaluateDecision(
    risk,
    permission,
    confidence,
    settings.confidenceThreshold
  );
  const chosenAction = selectChosenAction(possibleActions, finalDecision);
  completeStep("final_decision", `${finalDecision}: ${reasoning[0]}`);

  // Execute Action
  let executionStatus: DecisionLog["executionStatus"] = "idle";
  if (finalDecision === "approve") {
    await updateStep("execute_action", 0);
    executionStatus = "running";
    onProgress?.({
      stepIndex: stepIds.indexOf("execute_action"),
      stepId: "execute_action",
      message: "Executing...",
      pipeline: [...pipeline],
    });
    await delay(action.executionTimeMs);
    executionStatus = "success";
    completeStep("execute_action", `${action.name} executed successfully`);
  } else if (finalDecision === "reject") {
    completeStep("execute_action", "Execution blocked — action rejected");
    executionStatus = "cancelled";
  } else {
    completeStep("execute_action", "Awaiting user confirmation");
    executionStatus = "idle";
  }

  // Monitor Result
  await updateStep("monitor_result", 0);
  const execSuccess = executionStatus === "success";
  completeStep("monitor_result", execSuccess ? "No adverse effects detected" : "Monitoring deferred");

  // Store Memory
  await updateStep("store_memory", 0);
  const learningResult = generateLearningResult(finalDecision, execSuccess);
  completeStep("store_memory", "Decision logged to memory");

  onProgress?.({
    stepIndex: stepIds.length - 1,
    stepId: "store_memory",
    message: "Decision Complete",
    pipeline: [...pipeline],
  });

  return {
    id: generateId(),
    timestamp: new Date().toISOString(),
    request,
    intent,
    goal,
    context,
    risk,
    permission,
    confidence,
    confidenceFactors,
    possibleActions,
    chosenAction,
    finalDecision,
    executionStatus,
    learningResult,
    pipelineSteps: pipeline,
    memories,
  };
}
