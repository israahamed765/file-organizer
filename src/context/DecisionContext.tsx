"use client";

import React, { createContext, useContext, useState, useCallback, useEffect } from "react";
import type { DecisionLog, UserSettings } from "@/types/decision";
import { MOCK_DECISION_HISTORY } from "@/data/mock-decisions";

const DEFAULT_SETTINGS: UserSettings = {
  userRole: "operator",
  permissions: [
    "email:send",
    "calendar:write",
    "system:browser",
    "ai:generate",
    "database:read",
    "general:execute",
  ],
  confidenceThreshold: 90,
  riskTolerance: 60,
  autoApproveLowRisk: true,
  notificationsEnabled: true,
};

interface DecisionContextValue {
  currentDecision: DecisionLog | null;
  setCurrentDecision: (decision: DecisionLog | null) => void;
  history: DecisionLog[];
  addToHistory: (decision: DecisionLog) => void;
  settings: UserSettings;
  updateSettings: (settings: Partial<UserSettings>) => void;
  isProcessing: boolean;
  setIsProcessing: (value: boolean) => void;
}

const DecisionContext = createContext<DecisionContextValue | null>(null);

const STORAGE_KEY = "ai-decision-engine-history";
const SETTINGS_KEY = "ai-decision-engine-settings";

export function DecisionProvider({ children }: { children: React.ReactNode }) {
  const [currentDecision, setCurrentDecision] = useState<DecisionLog | null>(null);
  const [history, setHistory] = useState<DecisionLog[]>(MOCK_DECISION_HISTORY);
  const [settings, setSettings] = useState<UserSettings>(DEFAULT_SETTINGS);
  const [isProcessing, setIsProcessing] = useState(false);

  useEffect(() => {
    try {
      const stored = localStorage.getItem(STORAGE_KEY);
      if (stored) {
        const parsed = JSON.parse(stored) as DecisionLog[];
        setHistory([...parsed, ...MOCK_DECISION_HISTORY.filter((m) => !parsed.some((p) => p.id === m.id))]);
      }
      const storedSettings = localStorage.getItem(SETTINGS_KEY);
      if (storedSettings) {
        setSettings({ ...DEFAULT_SETTINGS, ...JSON.parse(storedSettings) });
      }
    } catch {
      // use defaults
    }
  }, []);

  const addToHistory = useCallback((decision: DecisionLog) => {
    setHistory((prev) => {
      const updated = [decision, ...prev.filter((d) => d.id !== decision.id)];
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(updated.slice(0, 50)));
      } catch {
        // storage full
      }
      return updated;
    });
    setCurrentDecision(decision);
  }, []);

  const updateSettings = useCallback((partial: Partial<UserSettings>) => {
    setSettings((prev) => {
      const updated = { ...prev, ...partial };
      try {
        localStorage.setItem(SETTINGS_KEY, JSON.stringify(updated));
      } catch {
        // ignore
      }
      return updated;
    });
  }, []);

  return (
    <DecisionContext.Provider
      value={{
        currentDecision,
        setCurrentDecision,
        history,
        addToHistory,
        settings,
        updateSettings,
        isProcessing,
        setIsProcessing,
      }}
    >
      {children}
    </DecisionContext.Provider>
  );
}

export function useDecision() {
  const ctx = useContext(DecisionContext);
  if (!ctx) throw new Error("useDecision must be used within DecisionProvider");
  return ctx;
}
