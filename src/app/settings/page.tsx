"use client";

import { motion } from "framer-motion";
import { useDecision } from "@/context/DecisionContext";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Slider } from "@/components/ui/slider";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Settings, Shield, User, Bell, RotateCcw } from "lucide-react";

const ALL_PERMISSIONS = [
  "email:send",
  "calendar:write",
  "system:browser",
  "ai:generate",
  "database:read",
  "database:write",
  "filesystem:delete",
  "finance:transfer",
  "finance:approve",
  "deploy:production",
  "admin",
  "general:execute",
];

const ROLES = ["operator", "admin", "viewer"];

export default function SettingsPage() {
  const { settings, updateSettings } = useDecision();

  const togglePermission = (perm: string) => {
    const current = settings.permissions;
    const updated = current.includes(perm)
      ? current.filter((p) => p !== perm)
      : [...current, perm];
    updateSettings({ permissions: updated });
  };

  const resetSettings = () => {
    updateSettings({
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
    });
  };

  return (
    <div className="min-h-screen pt-20 pb-10 px-4">
      <div className="container mx-auto max-w-3xl">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="mb-8"
        >
          <h1 className="text-3xl font-bold flex items-center gap-3">
            <Settings className="h-8 w-8 text-primary" />
            Settings
          </h1>
          <p className="text-muted-foreground mt-1">
            Configure decision engine parameters and user permissions
          </p>
        </motion.div>

        <div className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle className="text-base flex items-center gap-2">
                <User className="h-4 w-4" />
                User Role
              </CardTitle>
              <CardDescription>Select the active user role for permission checks</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="flex gap-2">
                {ROLES.map((role) => (
                  <Button
                    key={role}
                    variant={settings.userRole === role ? "default" : "outline"}
                    size="sm"
                    onClick={() => updateSettings({ userRole: role })}
                    className="capitalize"
                  >
                    {role}
                  </Button>
                ))}
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-base flex items-center gap-2">
                <Shield className="h-4 w-4" />
                Permissions
              </CardTitle>
              <CardDescription>Toggle available permissions for the current user</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="flex flex-wrap gap-2">
                {ALL_PERMISSIONS.map((perm) => (
                  <button
                    key={perm}
                    onClick={() => togglePermission(perm)}
                    className="transition-transform hover:scale-105"
                  >
                    <Badge
                      variant={settings.permissions.includes(perm) ? "success" : "outline"}
                      className="cursor-pointer"
                    >
                      {perm}
                    </Badge>
                  </button>
                ))}
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-base">Confidence Threshold</CardTitle>
              <CardDescription>
                Minimum confidence required for auto-approval (current: {settings.confidenceThreshold}%)
              </CardDescription>
            </CardHeader>
            <CardContent>
              <Slider
                value={[settings.confidenceThreshold]}
                onValueChange={([v]) => updateSettings({ confidenceThreshold: v })}
                min={50}
                max={100}
                step={5}
              />
              <div className="flex justify-between text-xs text-muted-foreground mt-2">
                <span>50% (Permissive)</span>
                <span>100% (Strict)</span>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-base">Risk Tolerance</CardTitle>
              <CardDescription>
                Maximum acceptable risk score (current: {settings.riskTolerance})
              </CardDescription>
            </CardHeader>
            <CardContent>
              <Slider
                value={[settings.riskTolerance]}
                onValueChange={([v]) => updateSettings({ riskTolerance: v })}
                min={20}
                max={100}
                step={5}
              />
              <div className="flex justify-between text-xs text-muted-foreground mt-2">
                <span>20 (Conservative)</span>
                <span>100 (Aggressive)</span>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-base flex items-center gap-2">
                <Bell className="h-4 w-4" />
                Preferences
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex items-center justify-between">
                <Label htmlFor="auto-approve">Auto-approve low risk actions</Label>
                <Switch
                  id="auto-approve"
                  checked={settings.autoApproveLowRisk}
                  onCheckedChange={(v) => updateSettings({ autoApproveLowRisk: v })}
                />
              </div>
              <div className="flex items-center justify-between">
                <Label htmlFor="notifications">Enable notifications</Label>
                <Switch
                  id="notifications"
                  checked={settings.notificationsEnabled}
                  onCheckedChange={(v) => updateSettings({ notificationsEnabled: v })}
                />
              </div>
            </CardContent>
          </Card>

          <Button variant="outline" onClick={resetSettings} className="w-full">
            <RotateCcw className="h-4 w-4" />
            Reset to Defaults
          </Button>
        </div>
      </div>
    </div>
  );
}
