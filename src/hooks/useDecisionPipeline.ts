"use client";

import { useState, useCallback } from "react";
import { useDecision } from "@/context/DecisionContext";
import { runDecisionPipeline, type PipelineProgress } from "@/lib/engines/run-pipeline";
import type { PipelineStep } from "@/types/decision";

export function useDecisionPipeline() {
  const { settings, addToHistory, setIsProcessing } = useDecision();
  const [pipeline, setPipeline] = useState<PipelineStep[]>([]);
  const [currentMessage, setCurrentMessage] = useState("");
  const [activeStepIndex, setActiveStepIndex] = useState(-1);
  const [error, setError] = useState<string | null>(null);

  const runPipeline = useCallback(
    async (request: string) => {
      if (!request.trim()) return null;
      setError(null);
      setIsProcessing(true);
      setActiveStepIndex(0);
      setCurrentMessage("Initializing decision pipeline...");

      try {
        const decision = await runDecisionPipeline(
          request.trim(),
          settings,
          (progress: PipelineProgress) => {
            setPipeline(progress.pipeline);
            setActiveStepIndex(progress.stepIndex);
            setCurrentMessage(progress.message);
          }
        );
        addToHistory(decision);
        setIsProcessing(false);
        return decision;
      } catch (err) {
        setError(err instanceof Error ? err.message : "Pipeline failed");
        setIsProcessing(false);
        return null;
      }
    },
    [settings, addToHistory, setIsProcessing]
  );

  const reset = useCallback(() => {
    setPipeline([]);
    setCurrentMessage("");
    setActiveStepIndex(-1);
    setError(null);
  }, []);

  return {
    runPipeline,
    pipeline,
    currentMessage,
    activeStepIndex,
    error,
    reset,
  };
}
