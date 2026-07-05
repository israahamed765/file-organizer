import type { ActionDefinition, PermissionCheck, PermissionStatus } from "@/types/decision";

const DEFAULT_USER_ROLE = "operator";
const DEFAULT_PERMISSIONS = [
  "email:send",
  "calendar:write",
  "system:browser",
  "ai:generate",
  "database:read",
  "general:execute",
];

export function checkPermissions(
  action: ActionDefinition,
  userRole: string = DEFAULT_USER_ROLE,
  userPermissions: string[] = DEFAULT_PERMISSIONS
): PermissionCheck {
  const required = action.permissionRequired;
  const granted = userPermissions.filter((p) => required.includes(p));
  const missing = required.filter((p) => !userPermissions.includes(p));

  let status: PermissionStatus;
  let explanation: string;

  if (action.requiresAdmin && userRole !== "admin") {
    status = "denied";
    explanation = `Action requires admin role. Current role: ${userRole}`;
  } else if (missing.length === 0) {
    status = "allowed";
    explanation = "All required permissions are granted for this user";
  } else if (missing.length < required.length && granted.length > 0) {
    status = "need_approval";
    explanation = `Partial permissions. Missing: ${missing.join(", ")}. Admin approval required`;
  } else {
    status = action.sensitive ? "need_approval" : "denied";
    explanation =
      status === "need_approval"
        ? "Sensitive action requires explicit user or admin approval"
        : `Insufficient permissions. Missing: ${missing.join(", ")}`;
  }

  return {
    status,
    userRole,
    requiredPermissions: required,
    grantedPermissions: granted,
    sensitiveAction: action.sensitive,
    adminApprovalRequired: action.requiresAdmin,
    explanation,
  };
}

export function getPermissionStatusColor(status: PermissionStatus): string {
  switch (status) {
    case "allowed":
      return "text-emerald-400";
    case "need_approval":
      return "text-amber-400";
    case "denied":
      return "text-red-400";
  }
}

export function getPermissionStatusLabel(status: PermissionStatus): string {
  switch (status) {
    case "allowed":
      return "Allowed";
    case "need_approval":
      return "Need Approval";
    case "denied":
      return "Denied";
  }
}
