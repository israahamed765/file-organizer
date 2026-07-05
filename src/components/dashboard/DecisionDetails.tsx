"use client";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { getPermissionStatusColor } from "@/lib/engines/permission-engine";
import { getPermissionStatusLabel } from "@/lib/engines/permission-engine";
import type { DecisionLog, MemoryItem } from "@/types/decision";
import { ConfidenceGauge } from "@/components/charts/ConfidenceGauge";
import { RiskGauge } from "@/components/charts/RiskGauge";
import { ConfidenceRadar } from "@/components/charts/ConfidenceRadar";
import {
  Target,
  FileText,
  Shield,
  Brain,
  ListChecks,
  Play,
  GraduationCap,
} from "lucide-react";
import { motion } from "framer-motion";
import { getDecisionColor, getRiskBgColor } from "@/lib/utils";

interface DecisionDetailsProps {
  decision: DecisionLog;
}

export function DecisionDetails({ decision }: DecisionDetailsProps) {
  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
      <div className="lg:col-span-1 space-y-4">
        <Card>
          <CardContent className="p-6 flex justify-center gap-8">
            <ConfidenceGauge value={decision.confidence} />
            <RiskGauge score={decision.risk.score} level={decision.risk.level} />
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm flex items-center gap-2">
              <Shield className="h-4 w-4" />
              Permission Status
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className={`text-lg font-semibold capitalize ${getPermissionStatusColor(decision.permission.status)}`}>
              {getPermissionStatusLabel(decision.permission.status)}
            </p>
            <p className="text-xs text-muted-foreground mt-1">{decision.permission.explanation}</p>
            <div className="mt-3 flex flex-wrap gap-1">
              {decision.permission.requiredPermissions.map((p) => (
                <Badge
                  key={p}
                  variant={decision.permission.grantedPermissions.includes(p) ? "success" : "destructive"}
                >
                  {p}
                </Badge>
              ))}
            </div>
          </CardContent>
        </Card>
      </div>

      <div className="lg:col-span-2 space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <InfoCard icon={<Target className="h-4 w-4" />} title="Current Goal" content={decision.goal} />
          <InfoCard icon={<FileText className="h-4 w-4" />} title="Current Context" content={decision.context} />
        </div>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm flex items-center gap-2">
              <Brain className="h-4 w-4" />
              Retrieved Memories
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            {decision.memories.length > 0 ? (
              decision.memories.map((mem) => <MemoryRow key={mem.id} memory={mem} />)
            ) : (
              <p className="text-sm text-muted-foreground">No memories retrieved</p>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm flex items-center gap-2">
              <ListChecks className="h-4 w-4" />
              Possible Actions
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            {decision.possibleActions.map((pa, i) => (
              <div
                key={pa.action.id}
                className={`p-3 rounded-lg border ${
                  decision.chosenAction?.action.id === pa.action.id
                    ? "border-primary/50 bg-primary/5"
                    : "border-border/50"
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="text-sm font-medium">{pa.action.name}</span>
                  <Badge variant="outline">Score: {pa.score}</Badge>
                </div>
                <p className="text-xs text-muted-foreground mt-1">{pa.reasoning}</p>
              </div>
            ))}
          </CardContent>
        </Card>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm flex items-center gap-2">
                <Play className="h-4 w-4" />
                Chosen Action
              </CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-sm font-medium">{decision.chosenAction?.action.name ?? "None"}</p>
              <p className={`text-sm font-semibold capitalize mt-2 ${getDecisionColor(decision.finalDecision)}`}>
                {decision.finalDecision.replace(/_/g, " ")}
              </p>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm">Execution Status</CardTitle>
            </CardHeader>
            <CardContent>
              <ExecutionBadge status={decision.executionStatus} />
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm flex items-center gap-2">
                <GraduationCap className="h-4 w-4" />
                Learning Result
              </CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-xs text-muted-foreground">{decision.learningResult}</p>
            </CardContent>
          </Card>
        </div>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm">Confidence Factors</CardTitle>
          </CardHeader>
          <CardContent>
            <ConfidenceRadar factors={decision.confidenceFactors} />
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm">Risk Assessment</CardTitle>
          </CardHeader>
          <CardContent>
            <Badge className={getRiskBgColor(decision.risk.level)}>{decision.risk.level}</Badge>
            <p className="text-sm mt-2">{decision.risk.explanation}</p>
            <ul className="mt-2 space-y-1">
              {decision.risk.factors.map((f, i) => (
                <li key={i} className="text-xs text-muted-foreground flex items-center gap-2">
                  <span className="w-1 h-1 rounded-full bg-orange-400" />
                  {f}
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

function InfoCard({ icon, title, content }: { icon: React.ReactNode; title: string; content: string }) {
  return (
    <Card>
      <CardHeader className="pb-2">
        <CardTitle className="text-sm flex items-center gap-2">
          {icon}
          {title}
        </CardTitle>
      </CardHeader>
      <CardContent>
        <p className="text-sm text-muted-foreground">{content}</p>
      </CardContent>
    </Card>
  );
}

function MemoryRow({ memory }: { memory: MemoryItem }) {
  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      className="flex items-start gap-2 p-2 rounded-lg bg-secondary/30"
    >
      <Badge variant="outline" className="shrink-0 text-[10px]">
        {memory.type.replace("_", " ")}
      </Badge>
      <div className="flex-1 min-w-0">
        <p className="text-xs">{memory.content}</p>
        <span className="text-[10px] text-muted-foreground">
          Relevance: {Math.round(memory.relevance * 100)}%
        </span>
      </div>
    </motion.div>
  );
}

function ExecutionBadge({ status }: { status: string }) {
  const variants: Record<string, "success" | "warning" | "destructive" | "outline"> = {
    success: "success",
    running: "warning",
    failed: "destructive",
    cancelled: "destructive",
    idle: "outline",
  };
  return (
    <Badge variant={variants[status] ?? "outline"} className="capitalize">
      {status}
    </Badge>
  );
}
