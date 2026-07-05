"use client";

import Link from "next/link";
import { motion } from "framer-motion";
import {
  Brain,
  Shield,
  Zap,
  GitBranch,
  ArrowRight,
  CheckCircle2,
  AlertTriangle,
  Lock,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { PipelineFlow } from "@/components/pipeline/PipelineFlow";
import { PIPELINE_STEPS } from "@/lib/engines/pipeline";

const FEATURES = [
  {
    icon: Brain,
    title: "Intent Detection",
    description: "Parses every request to understand what the user truly wants before any action is taken.",
  },
  {
    icon: Shield,
    title: "Risk Assessment",
    description: "Multi-factor risk scoring evaluates blast radius, reversibility, and policy compliance.",
  },
  {
    icon: Lock,
    title: "Permission Engine",
    description: "Validates user roles, permissions, and admin approval requirements in real-time.",
  },
  {
    icon: Zap,
    title: "Confidence Scoring",
    description: "Calculates confidence from intent clarity, context, memory, and historical success.",
  },
  {
    icon: GitBranch,
    title: "Decision Rules",
    description: "Rule-based engine that approves, rejects, or requests confirmation based on thresholds.",
  },
  {
    icon: AlertTriangle,
    title: "Safety First",
    description: "Never executes blindly. High-risk actions always require explicit user confirmation.",
  },
];

const RULES = [
  { condition: "IF Risk > 80", action: "Reject", color: "text-red-400" },
  { condition: "IF Permission == false", action: "Reject", color: "text-red-400" },
  { condition: "IF Confidence < 90", action: "Ask Confirmation", color: "text-amber-400" },
  { condition: "IF Safe && Permission && Confidence > 90", action: "Approve", color: "text-emerald-400" },
];

export default function LandingPage() {
  return (
    <div className="min-h-screen grid-bg">
      {/* Hero */}
      <section className="pt-32 pb-20 px-4">
        <div className="container mx-auto text-center max-w-4xl">
          <motion.div
            initial={{ opacity: 0, y: 30 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.8 }}
          >
            <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full glass text-sm text-primary mb-6">
              <Brain className="h-4 w-4" />
              Autonomous AI Decision System
            </div>
            <h1 className="text-5xl md:text-7xl font-bold tracking-tight mb-6">
              AI That Knows{" "}
              <span className="text-gradient">When to Stop</span>
            </h1>
            <p className="text-lg md:text-xl text-muted-foreground max-w-2xl mx-auto mb-10">
              Not a chatbot. An intelligent Decision Engine that thinks through every action —
              assessing risk, checking permissions, and calculating confidence before executing anything.
            </p>
            <div className="flex flex-col sm:flex-row items-center justify-center gap-4">
              <Button variant="glow" size="lg" asChild>
                <Link href="/simulator">
                  Launch Simulator
                  <ArrowRight className="h-4 w-4" />
                </Link>
              </Button>
              <Button variant="outline" size="lg" asChild>
                <Link href="/dashboard">View Dashboard</Link>
              </Button>
            </div>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, y: 40 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.4, duration: 0.8 }}
            className="mt-16 glass-card p-6 rounded-2xl"
          >
            <PipelineFlow activeIndex={5} />
          </motion.div>
        </div>
      </section>

      {/* Features */}
      <section id="features" className="py-20 px-4">
        <div className="container mx-auto">
          <motion.div
            initial={{ opacity: 0 }}
            whileInView={{ opacity: 1 }}
            viewport={{ once: true }}
            className="text-center mb-12"
          >
            <h2 className="text-3xl md:text-4xl font-bold mb-4">Engine Capabilities</h2>
            <p className="text-muted-foreground max-w-xl mx-auto">
              Every request passes through a comprehensive decision pipeline before any action is taken.
            </p>
          </motion.div>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {FEATURES.map((feature, index) => (
              <motion.div
                key={feature.title}
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ delay: index * 0.1 }}
              >
                <Card className="h-full hover:border-primary/30 transition-colors">
                  <CardContent className="p-6">
                    <div className="p-3 rounded-xl bg-primary/10 text-primary w-fit mb-4">
                      <feature.icon className="h-6 w-6" />
                    </div>
                    <h3 className="text-lg font-semibold mb-2">{feature.title}</h3>
                    <p className="text-sm text-muted-foreground">{feature.description}</p>
                  </CardContent>
                </Card>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* Pipeline */}
      <section id="pipeline" className="py-20 px-4">
        <div className="container mx-auto">
          <motion.div
            initial={{ opacity: 0 }}
            whileInView={{ opacity: 1 }}
            viewport={{ once: true }}
            className="text-center mb-12"
          >
            <h2 className="text-3xl md:text-4xl font-bold mb-4">Decision Pipeline</h2>
            <p className="text-muted-foreground">
              13 stages of analysis before any action is executed
            </p>
          </motion.div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3">
            {PIPELINE_STEPS.map((step, index) => (
              <motion.div
                key={step.id}
                initial={{ opacity: 0, scale: 0.9 }}
                whileInView={{ opacity: 1, scale: 1 }}
                viewport={{ once: true }}
                transition={{ delay: index * 0.05 }}
                className="glass-card p-4 rounded-xl"
              >
                <div className="flex items-center gap-3 mb-2">
                  <span className="flex items-center justify-center w-7 h-7 rounded-full bg-primary/20 text-primary text-xs font-bold">
                    {index + 1}
                  </span>
                  <span className="text-sm font-medium">{step.label}</span>
                </div>
                <p className="text-xs text-muted-foreground">{step.description}</p>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* How it works */}
      <section id="how-it-works" className="py-20 px-4">
        <div className="container mx-auto max-w-3xl">
          <motion.div
            initial={{ opacity: 0 }}
            whileInView={{ opacity: 1 }}
            viewport={{ once: true }}
            className="text-center mb-12"
          >
            <h2 className="text-3xl md:text-4xl font-bold mb-4">Decision Rules</h2>
            <p className="text-muted-foreground">
              The engine follows strict rules to determine the final verdict
            </p>
          </motion.div>
          <div className="space-y-3">
            {RULES.map((rule, index) => (
              <motion.div
                key={rule.condition}
                initial={{ opacity: 0, x: -20 }}
                whileInView={{ opacity: 1, x: 0 }}
                viewport={{ once: true }}
                transition={{ delay: index * 0.1 }}
                className="glass-card p-4 rounded-xl flex items-center justify-between"
              >
                <code className="text-sm font-mono text-muted-foreground">{rule.condition}</code>
                <div className="flex items-center gap-2">
                  <ArrowRight className="h-4 w-4 text-muted-foreground" />
                  <span className={`font-semibold ${rule.color}`}>{rule.action}</span>
                </div>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* CTA */}
      <section className="py-20 px-4">
        <div className="container mx-auto">
          <motion.div
            initial={{ opacity: 0, scale: 0.95 }}
            whileInView={{ opacity: 1, scale: 1 }}
            viewport={{ once: true }}
            className="glass-card rounded-2xl p-12 text-center gradient-border"
          >
            <CheckCircle2 className="h-12 w-12 text-primary mx-auto mb-4" />
            <h2 className="text-3xl font-bold mb-4">Ready to Test the Engine?</h2>
            <p className="text-muted-foreground mb-8 max-w-lg mx-auto">
              Enter a request and watch the AI think through every step before making a decision.
            </p>
            <Button variant="glow" size="lg" asChild>
              <Link href="/simulator">
                Open Decision Simulator
                <ArrowRight className="h-4 w-4" />
              </Link>
            </Button>
          </motion.div>
        </div>
      </section>

      <footer className="border-t border-border/50 py-8 px-4">
        <div className="container mx-auto flex flex-col sm:flex-row items-center justify-between gap-4 text-sm text-muted-foreground">
          <div className="flex items-center gap-2">
            <Brain className="h-4 w-4 text-primary" />
            AI Decision Engine
          </div>
          <p>Built for autonomous AI safety and transparency</p>
        </div>
      </footer>
    </div>
  );
}
