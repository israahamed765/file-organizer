"use client";

import { motion } from "framer-motion";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { formatTimestamp, getDecisionColor, getRiskBgColor } from "@/lib/utils";
import type { DecisionLog } from "@/types/decision";
import {
  Target,
  Shield,
  Zap,
  Brain,
  CheckCircle2,
  XCircle,
  AlertTriangle,
  Clock,
} from "lucide-react";

interface DecisionTimelineProps {
  decisions: DecisionLog[];
  onSelect?: (decision: DecisionLog) => void;
  selectedId?: string;
}

export function DecisionTimeline({ decisions, onSelect, selectedId }: DecisionTimelineProps) {
  return (
    <Card className="h-full">
      <CardHeader className="pb-3">
        <CardTitle className="text-base flex items-center gap-2">
          <Clock className="h-4 w-4 text-primary" />
          Decision Timeline
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-3 max-h-[400px] overflow-y-auto">
        {decisions.slice(0, 10).map((decision, index) => (
          <motion.button
            key={decision.id}
            initial={{ opacity: 0, x: -10 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ delay: index * 0.05 }}
            onClick={() => onSelect?.(decision)}
            className={`w-full text-left p-3 rounded-lg border transition-all hover:bg-secondary/50 ${
              selectedId === decision.id ? "border-primary/50 bg-primary/5" : "border-border/50"
            }`}
          >
            <div className="flex items-start justify-between gap-2">
              <p className="text-sm font-medium line-clamp-1">{decision.request}</p>
              <DecisionIcon decision={decision.finalDecision} />
            </div>
            <div className="flex items-center gap-2 mt-2">
              <span className="text-xs text-muted-foreground">{formatTimestamp(decision.timestamp)}</span>
              <Badge variant="outline" className={getRiskBgColor(decision.risk.level)}>
                {decision.risk.level}
              </Badge>
              <span className={`text-xs font-medium ${getDecisionColor(decision.finalDecision)}`}>
                {decision.finalDecision.replace("_", " ")}
              </span>
            </div>
          </motion.button>
        ))}
      </CardContent>
    </Card>
  );
}

function DecisionIcon({ decision }: { decision: string }) {
  switch (decision) {
    case "approve":
      return <CheckCircle2 className="h-4 w-4 text-emerald-400 shrink-0" />;
    case "reject":
      return <XCircle className="h-4 w-4 text-red-400 shrink-0" />;
    case "ask_confirmation":
      return <AlertTriangle className="h-4 w-4 text-amber-400 shrink-0" />;
    default:
      return <Clock className="h-4 w-4 text-muted-foreground shrink-0" />;
  }
}

interface StatCardProps {
  title: string;
  value: string | number;
  icon: React.ReactNode;
  trend?: string;
  delay?: number;
}

export function StatCard({ title, value, icon, trend, delay = 0 }: StatCardProps) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay }}
    >
      <Card>
        <CardContent className="p-6">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-muted-foreground">{title}</p>
              <p className="text-2xl font-bold mt-1">{value}</p>
              {trend && <p className="text-xs text-muted-foreground mt-1">{trend}</p>}
            </div>
            <div className="p-3 rounded-xl bg-primary/10 text-primary">{icon}</div>
          </div>
        </CardContent>
      </Card>
    </motion.div>
  );
}

export function DashboardIcons() {
  return {
    target: <Target className="h-5 w-5" />,
    shield: <Shield className="h-5 w-5" />,
    zap: <Zap className="h-5 w-5" />,
    brain: <Brain className="h-5 w-5" />,
  };
}
