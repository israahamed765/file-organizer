"use client";

import { motion } from "framer-motion";
import { CheckCircle2, Circle, Loader2, XCircle } from "lucide-react";
import { cn } from "@/lib/utils";
import type { PipelineStep } from "@/types/decision";

interface DecisionPipelineProps {
  steps: PipelineStep[];
  activeIndex?: number;
  className?: string;
}

export function DecisionPipeline({ steps, activeIndex = -1, className }: DecisionPipelineProps) {
  if (steps.length === 0) return null;

  return (
    <div className={cn("space-y-1", className)}>
      {steps.map((step, index) => {
        const isActive = index === activeIndex;
        const isCompleted = step.status === "completed";
        const isError = step.status === "error";
        const isRunning = step.status === "running" || isActive;

        return (
          <motion.div
            key={step.id}
            initial={{ opacity: 0, x: -20 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ delay: index * 0.05 }}
            className={cn(
              "flex items-start gap-3 rounded-lg p-3 transition-all duration-300",
              isRunning && "bg-primary/10 border border-primary/20",
              isCompleted && "opacity-80",
              !isRunning && !isCompleted && "opacity-40"
            )}
          >
            <div className="mt-0.5 shrink-0">
              {isCompleted ? (
                <CheckCircle2 className="h-5 w-5 text-emerald-400" />
              ) : isError ? (
                <XCircle className="h-5 w-5 text-red-400" />
              ) : isRunning ? (
                <Loader2 className="h-5 w-5 text-primary animate-spin" />
              ) : (
                <Circle className="h-5 w-5 text-muted-foreground" />
              )}
            </div>
            <div className="flex-1 min-w-0">
              <div className="flex items-center justify-between gap-2">
                <span className={cn("text-sm font-medium", isRunning && "text-primary")}>
                  {step.label}
                </span>
                {step.duration && (
                  <span className="text-xs text-muted-foreground">{step.duration}ms</span>
                )}
              </div>
              <p className="text-xs text-muted-foreground mt-0.5">{step.description}</p>
              {step.output && isCompleted && (
                <motion.p
                  initial={{ opacity: 0, height: 0 }}
                  animate={{ opacity: 1, height: "auto" }}
                  className="text-xs text-emerald-400/80 mt-1 font-mono"
                >
                  → {step.output}
                </motion.p>
              )}
            </div>
            {index < steps.length - 1 && (
              <div className="absolute left-[1.65rem] mt-8 w-px h-4 bg-border hidden" />
            )}
          </motion.div>
        );
      })}
    </div>
  );
}
