"use client";

import { motion } from "framer-motion";
import { PIPELINE_STEPS } from "@/lib/engines/pipeline";
import { cn } from "@/lib/utils";

interface PipelineFlowProps {
  activeIndex?: number;
  className?: string;
}

export function PipelineFlow({ activeIndex = -1, className }: PipelineFlowProps) {
  return (
    <div className={cn("overflow-x-auto pb-4", className)}>
      <div className="flex items-center gap-1 min-w-max px-2">
        {PIPELINE_STEPS.map((step, index) => {
          const isActive = index === activeIndex;
          const isCompleted = activeIndex > index;
          const isPending = activeIndex < index;

          return (
            <div key={step.id} className="flex items-center">
              <motion.div
                initial={{ scale: 0.8, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                transition={{ delay: index * 0.08 }}
                className={cn(
                  "relative flex flex-col items-center px-2 py-3 rounded-lg min-w-[90px] transition-all duration-500",
                  isActive && "bg-primary/20 border border-primary/40 shadow-lg shadow-primary/20",
                  isCompleted && "bg-emerald-500/10 border border-emerald-500/20",
                  isPending && "opacity-40"
                )}
              >
                <div
                  className={cn(
                    "w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold mb-1 transition-colors",
                    isActive && "bg-primary text-white animate-pulse",
                    isCompleted && "bg-emerald-500/30 text-emerald-400",
                    isPending && "bg-secondary text-muted-foreground"
                  )}
                >
                  {index + 1}
                </div>
                <span className="text-[10px] text-center leading-tight font-medium">
                  {step.label}
                </span>
              </motion.div>
              {index < PIPELINE_STEPS.length - 1 && (
                <motion.div
                  className={cn(
                    "w-6 h-0.5 transition-colors duration-500",
                    isCompleted ? "bg-emerald-500/50" : "bg-border"
                  )}
                  initial={{ scaleX: 0 }}
                  animate={{ scaleX: 1 }}
                  transition={{ delay: index * 0.08 + 0.1 }}
                />
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
