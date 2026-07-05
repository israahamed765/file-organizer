"use client";

import { useState } from "react";
import { motion } from "framer-motion";
import { useDecision } from "@/context/DecisionContext";
import { StatCard, DecisionTimeline, DashboardIcons } from "@/components/dashboard/DecisionTimeline";
import { DecisionDetails } from "@/components/dashboard/DecisionDetails";
import { DecisionPipeline } from "@/components/pipeline/DecisionPipeline";
import { PipelineFlow } from "@/components/pipeline/PipelineFlow";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { getMemoriesByType } from "@/data/mock-memories";
import { Badge } from "@/components/ui/badge";
import { Brain, Database } from "lucide-react";

export default function DashboardPage() {
  const { currentDecision, history, isProcessing } = useDecision();
  const [selected, setSelected] = useState(currentDecision ?? history[0] ?? null);
  const icons = DashboardIcons();

  const approved = history.filter((d) => d.finalDecision === "approve").length;
  const avgConfidence = history.length
    ? Math.round(history.reduce((s, d) => s + d.confidence, 0) / history.length)
    : 0;

  const memoryTypes = ["short_term", "long_term", "semantic", "working"] as const;

  return (
    <div className="min-h-screen pt-20 pb-10 px-4">
      <div className="container mx-auto">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="mb-8"
        >
          <h1 className="text-3xl font-bold">Decision Dashboard</h1>
          <p className="text-muted-foreground mt-1">
            Real-time view of AI decision-making process and outcomes
          </p>
        </motion.div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
          <StatCard title="Total Decisions" value={history.length} icon={icons.brain} delay={0} />
          <StatCard title="Approved" value={approved} icon={icons.target} trend={`${history.length ? Math.round((approved / history.length) * 100) : 0}% approval rate`} delay={0.1} />
          <StatCard title="Avg Confidence" value={`${avgConfidence}%`} icon={icons.zap} delay={0.2} />
          <StatCard title="Active Pipeline" value={isProcessing ? "Running" : "Idle"} icon={icons.shield} delay={0.3} />
        </div>

        {isProcessing && currentDecision?.pipelineSteps && (
          <Card className="mb-8">
            <CardHeader>
              <CardTitle className="text-base">Live Pipeline</CardTitle>
            </CardHeader>
            <CardContent>
              <PipelineFlow activeIndex={currentDecision.pipelineSteps.findIndex((s) => s.status === "running")} />
              <DecisionPipeline steps={currentDecision.pipelineSteps} />
            </CardContent>
          </Card>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-4 gap-6 mb-8">
          <div className="lg:col-span-1">
            <DecisionTimeline
              decisions={history}
              onSelect={setSelected}
              selectedId={selected?.id}
            />
          </div>
          <div className="lg:col-span-3">
            {selected ? (
              <motion.div
                key={selected.id}
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
              >
                <div className="mb-4 p-4 glass-card rounded-xl">
                  <p className="text-sm text-muted-foreground">Request</p>
                  <p className="text-lg font-medium">{selected.request}</p>
                  <div className="flex gap-2 mt-2">
                    <Badge variant="outline">Intent: {selected.intent}</Badge>
                    <Badge variant="outline">{selected.finalDecision.replace(/_/g, " ")}</Badge>
                  </div>
                </div>
                <DecisionDetails decision={selected} />
              </motion.div>
            ) : (
              <Card className="h-64 flex items-center justify-center">
                <p className="text-muted-foreground">Select a decision to view details</p>
              </Card>
            )}
          </div>
        </div>

        <Card>
          <CardHeader>
            <CardTitle className="text-base flex items-center gap-2">
              <Database className="h-4 w-4" />
              Memory Systems
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {memoryTypes.map((type) => {
                const memories = getMemoriesByType(type);
                return (
                  <div key={type} className="p-4 rounded-xl bg-secondary/30 border border-border/50">
                    <div className="flex items-center gap-2 mb-3">
                      <Brain className="h-4 w-4 text-primary" />
                      <span className="text-sm font-medium capitalize">{type.replace("_", "-")}</span>
                      <Badge variant="outline" className="ml-auto">{memories.length}</Badge>
                    </div>
                    <div className="space-y-2">
                      {memories.slice(0, 2).map((m) => (
                        <p key={m.id} className="text-xs text-muted-foreground line-clamp-2">{m.content}</p>
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
