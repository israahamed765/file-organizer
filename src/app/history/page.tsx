"use client";

import { useState, useMemo } from "react";
import { motion } from "framer-motion";
import { useDecision } from "@/context/DecisionContext";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Search,
  Download,
  Filter,
  CheckCircle2,
  XCircle,
  AlertTriangle,
} from "lucide-react";
import { formatTimestamp, getDecisionColor, getRiskBgColor, exportToJson } from "@/lib/utils";
import type { FinalDecision } from "@/types/decision";

export default function HistoryPage() {
  const { history } = useDecision();
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState<FinalDecision | "all">("all");

  const filtered = useMemo(() => {
    return history.filter((d) => {
      const matchesSearch =
        d.request.toLowerCase().includes(search.toLowerCase()) ||
        d.intent.toLowerCase().includes(search.toLowerCase());
      const matchesFilter = filter === "all" || d.finalDecision === filter;
      return matchesSearch && matchesFilter;
    });
  }, [history, search, filter]);

  const handleExport = () => {
    exportToJson(filtered, `decision-logs-${new Date().toISOString().split("T")[0]}.json`);
  };

  return (
    <div className="min-h-screen pt-20 pb-10 px-4">
      <div className="container mx-auto max-w-5xl">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="mb-8"
        >
          <h1 className="text-3xl font-bold">Decision History</h1>
          <p className="text-muted-foreground mt-1">
            Browse, search, and export past decision logs
          </p>
        </motion.div>

        <div className="flex flex-col sm:flex-row gap-4 mb-6">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Search decisions..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="pl-10"
            />
          </div>
          <Tabs value={filter} onValueChange={(v) => setFilter(v as FinalDecision | "all")}>
            <TabsList>
              <TabsTrigger value="all">All</TabsTrigger>
              <TabsTrigger value="approve">Approved</TabsTrigger>
              <TabsTrigger value="reject">Rejected</TabsTrigger>
              <TabsTrigger value="ask_confirmation">Pending</TabsTrigger>
            </TabsList>
          </Tabs>
          <Button variant="outline" onClick={handleExport}>
            <Download className="h-4 w-4" />
            Export
          </Button>
        </div>

        <div className="space-y-3">
          {filtered.length === 0 ? (
            <Card className="p-12 text-center">
              <Filter className="h-8 w-8 text-muted-foreground mx-auto mb-3" />
              <p className="text-muted-foreground">No decisions match your filters</p>
            </Card>
          ) : (
            filtered.map((decision, index) => (
              <motion.div
                key={decision.id}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: index * 0.03 }}
              >
                <Card className="hover:border-primary/20 transition-colors">
                  <CardContent className="p-4">
                    <div className="flex items-start gap-4">
                      <DecisionStatusIcon decision={decision.finalDecision} />
                      <div className="flex-1 min-w-0">
                        <div className="flex items-start justify-between gap-4">
                          <div>
                            <p className="font-medium">{decision.request}</p>
                            <p className="text-xs text-muted-foreground mt-1">
                              {formatTimestamp(decision.timestamp)} • Intent: {decision.intent}
                            </p>
                          </div>
                          <div className="flex items-center gap-2 shrink-0">
                            <Badge variant="outline">Conf: {decision.confidence}%</Badge>
                            <Badge className={getRiskBgColor(decision.risk.level)}>
                              {decision.risk.level}
                            </Badge>
                          </div>
                        </div>
                        <div className="flex items-center gap-3 mt-3">
                          <span className={`text-sm font-medium capitalize ${getDecisionColor(decision.finalDecision)}`}>
                            {decision.finalDecision.replace(/_/g, " ")}
                          </span>
                          {decision.chosenAction && (
                            <span className="text-xs text-muted-foreground">
                              → {decision.chosenAction.action.name}
                            </span>
                          )}
                          <Badge variant="outline" className="capitalize ml-auto">
                            {decision.executionStatus}
                          </Badge>
                        </div>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              </motion.div>
            ))
          )}
        </div>

        <p className="text-center text-sm text-muted-foreground mt-6">
          Showing {filtered.length} of {history.length} decisions
        </p>
      </div>
    </div>
  );
}

function DecisionStatusIcon({ decision }: { decision: string }) {
  const icons = {
    approve: <CheckCircle2 className="h-5 w-5 text-emerald-400" />,
    reject: <XCircle className="h-5 w-5 text-red-400" />,
    ask_confirmation: <AlertTriangle className="h-5 w-5 text-amber-400" />,
  };
  return (
    <div className="p-2 rounded-lg bg-secondary/50 shrink-0">
      {icons[decision as keyof typeof icons] ?? icons.ask_confirmation}
    </div>
  );
}
