"use client";

import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { useDecisionPipeline } from "@/hooks/useDecisionPipeline";
import { useDecision } from "@/context/DecisionContext";
import { EXAMPLE_REQUESTS } from "@/data/action-definitions";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { PipelineFlow } from "@/components/pipeline/PipelineFlow";
import { DecisionPipeline } from "@/components/pipeline/DecisionPipeline";
import { DecisionDetails } from "@/components/dashboard/DecisionDetails";
import { Progress } from "@/components/ui/progress";
import {
  Play,
  RotateCcw,
  Sparkles,
  Loader2,
  CheckCircle2,
} from "lucide-react";
import { PIPELINE_STEPS } from "@/lib/engines/pipeline";
import { getDecisionColor } from "@/lib/utils";

export default function SimulatorPage() {
  const [request, setRequest] = useState("");
  const [completed, setCompleted] = useState(false);
  const { runPipeline, pipeline, currentMessage, activeStepIndex, error, reset } = useDecisionPipeline();
  const { isProcessing, currentDecision } = useDecision();

  const handleRun = async () => {
    setCompleted(false);
    reset();
    const result = await runPipeline(request);
    if (result) setCompleted(true);
  };

  const handleExample = (example: string) => {
    setRequest(example);
    setCompleted(false);
    reset();
  };

  const progress = pipeline.length > 0
    ? (pipeline.filter((s) => s.status === "completed").length / PIPELINE_STEPS.length) * 100
    : 0;

  return (
    <div className="min-h-screen pt-20 pb-10 px-4">
      <div className="container mx-auto max-w-6xl">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="mb-8"
        >
          <h1 className="text-3xl font-bold flex items-center gap-3">
            <Sparkles className="h-8 w-8 text-primary" />
            Decision Simulator
          </h1>
          <p className="text-muted-foreground mt-1">
            Enter a request and watch the AI think through every step before deciding
          </p>
        </motion.div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-1 space-y-4">
            <Card>
              <CardHeader>
                <CardTitle className="text-base">User Request</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <Textarea
                  placeholder="e.g., Delete all files in downloads folder"
                  value={request}
                  onChange={(e) => setRequest(e.target.value)}
                  rows={4}
                  disabled={isProcessing}
                />
                <Button
                  variant="glow"
                  className="w-full"
                  onClick={handleRun}
                  disabled={!request.trim() || isProcessing}
                >
                  {isProcessing ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      Processing...
                    </>
                  ) : (
                    <>
                      <Play className="h-4 w-4" />
                      Run Decision Pipeline
                    </>
                  )}
                </Button>
                {(completed || pipeline.length > 0) && !isProcessing && (
                  <Button variant="outline" className="w-full" onClick={() => { reset(); setCompleted(false); setRequest(""); }}>
                    <RotateCcw className="h-4 w-4" />
                    Reset
                  </Button>
                )}
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="text-base">Example Requests</CardTitle>
              </CardHeader>
              <CardContent className="space-y-2">
                {EXAMPLE_REQUESTS.map((example) => (
                  <button
                    key={example}
                    onClick={() => handleExample(example)}
                    disabled={isProcessing}
                    className="w-full text-left p-3 rounded-lg text-sm border border-border/50 hover:bg-secondary/50 hover:border-primary/30 transition-all disabled:opacity-50"
                  >
                    {example}
                  </button>
                ))}
              </CardContent>
            </Card>
          </div>

          <div className="lg:col-span-2 space-y-4">
            {(isProcessing || pipeline.length > 0) && (
              <Card>
                <CardHeader className="pb-3">
                  <div className="flex items-center justify-between">
                    <CardTitle className="text-base">Decision Pipeline</CardTitle>
                    {isProcessing && (
                      <Badge variant="outline" className="animate-pulse">
                        {currentMessage}
                      </Badge>
                    )}
                    {completed && (
                      <Badge variant="success" className="flex items-center gap-1">
                        <CheckCircle2 className="h-3 w-3" />
                        Decision Complete
                      </Badge>
                    )}
                  </div>
                  <Progress value={progress} className="mt-3" />
                </CardHeader>
                <CardContent>
                  <PipelineFlow activeIndex={activeStepIndex} />
                  <div className="mt-4 max-h-[400px] overflow-y-auto">
                    <DecisionPipeline steps={pipeline} activeIndex={activeStepIndex} />
                  </div>
                </CardContent>
              </Card>
            )}

            {error && (
              <Card className="border-red-500/30">
                <CardContent className="p-4 text-red-400 text-sm">{error}</CardContent>
              </Card>
            )}

            <AnimatePresence>
              {completed && currentDecision && (
                <motion.div
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0 }}
                >
                  <Card className="border-primary/30">
                    <CardHeader>
                      <div className="flex items-center justify-between">
                        <CardTitle className="text-base">Final Decision</CardTitle>
                        <span className={`text-lg font-bold capitalize ${getDecisionColor(currentDecision.finalDecision)}`}>
                          {currentDecision.finalDecision.replace(/_/g, " ")}
                        </span>
                      </div>
                    </CardHeader>
                    <CardContent>
                      <DecisionDetails decision={currentDecision} />
                    </CardContent>
                  </Card>
                </motion.div>
              )}
            </AnimatePresence>

            {!isProcessing && pipeline.length === 0 && (
              <Card className="h-64 flex flex-col items-center justify-center text-center p-8">
                <Sparkles className="h-12 w-12 text-primary/50 mb-4" />
                <h3 className="text-lg font-medium mb-2">Ready to Simulate</h3>
                <p className="text-sm text-muted-foreground max-w-md">
                  Enter a request or select an example. The engine will analyze intent, assess risk,
                  check permissions, and calculate confidence before making a decision.
                </p>
              </Card>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
