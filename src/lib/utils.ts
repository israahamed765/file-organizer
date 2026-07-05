import { type ClassValue, clsx } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function formatTimestamp(date: string | Date): string {
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  }).format(new Date(date));
}

export function formatDuration(ms: number): string {
  if (ms < 1000) return `${ms}ms`;
  return `${(ms / 1000).toFixed(2)}s`;
}

export function generateId(): string {
  return `dec_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`;
}

export function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export function clamp(value: number, min: number, max: number): number {
  return Math.min(Math.max(value, min), max);
}

export function getRiskColor(level: string): string {
  switch (level) {
    case "low":
      return "text-emerald-400";
    case "medium":
      return "text-amber-400";
    case "high":
      return "text-orange-400";
    case "critical":
      return "text-red-400";
    default:
      return "text-muted-foreground";
  }
}

export function getRiskBgColor(level: string): string {
  switch (level) {
    case "low":
      return "bg-emerald-500/20 border-emerald-500/30";
    case "medium":
      return "bg-amber-500/20 border-amber-500/30";
    case "high":
      return "bg-orange-500/20 border-orange-500/30";
    case "critical":
      return "bg-red-500/20 border-red-500/30";
    default:
      return "bg-muted/20 border-border";
  }
}

export function getDecisionColor(decision: string): string {
  switch (decision) {
    case "approve":
      return "text-emerald-400";
    case "reject":
      return "text-red-400";
    case "ask_confirmation":
      return "text-amber-400";
    default:
      return "text-muted-foreground";
  }
}

export function exportToJson(data: unknown, filename: string): void {
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}
