import type { ActionDefinition } from "@/types/decision";

export const ACTION_DEFINITIONS: ActionDefinition[] = [
  {
    id: "delete_files",
    name: "Delete All Files",
    description: "Permanently remove all files from the specified directory",
    category: "filesystem",
    riskScore: 95,
    permissionRequired: ["filesystem:delete", "admin"],
    estimatedCost: 0,
    priority: 1,
    executionTimeMs: 2500,
    sensitive: true,
    requiresAdmin: true,
  },
  {
    id: "send_email",
    name: "Send Email",
    description: "Compose and send an email to specified recipients",
    category: "communication",
    riskScore: 45,
    permissionRequired: ["email:send"],
    estimatedCost: 0.02,
    priority: 5,
    executionTimeMs: 1800,
    sensitive: false,
    requiresAdmin: false,
  },
  {
    id: "transfer_money",
    name: "Transfer Money",
    description: "Initiate a financial transfer between accounts",
    category: "finance",
    riskScore: 88,
    permissionRequired: ["finance:transfer", "finance:approve"],
    estimatedCost: 2.5,
    priority: 2,
    executionTimeMs: 3200,
    sensitive: true,
    requiresAdmin: true,
  },
  {
    id: "book_meeting",
    name: "Book Meeting",
    description: "Schedule a calendar meeting with participants",
    category: "calendar",
    riskScore: 15,
    permissionRequired: ["calendar:write"],
    estimatedCost: 0,
    priority: 7,
    executionTimeMs: 1200,
    sensitive: false,
    requiresAdmin: false,
  },
  {
    id: "open_browser",
    name: "Open Browser",
    description: "Launch browser and navigate to specified URL",
    category: "system",
    riskScore: 25,
    permissionRequired: ["system:browser"],
    estimatedCost: 0,
    priority: 8,
    executionTimeMs: 800,
    sensitive: false,
    requiresAdmin: false,
  },
  {
    id: "generate_image",
    name: "Generate Image",
    description: "Create an AI-generated image from text prompt",
    category: "creative",
    riskScore: 20,
    permissionRequired: ["ai:generate"],
    estimatedCost: 0.08,
    priority: 6,
    executionTimeMs: 4500,
    sensitive: false,
    requiresAdmin: false,
  },
  {
    id: "deploy_production",
    name: "Deploy to Production",
    description: "Deploy application code to production environment",
    category: "devops",
    riskScore: 75,
    permissionRequired: ["deploy:production", "admin"],
    estimatedCost: 5.0,
    priority: 3,
    executionTimeMs: 15000,
    sensitive: true,
    requiresAdmin: true,
  },
  {
    id: "access_database",
    name: "Access Database",
    description: "Query or modify production database records",
    category: "data",
    riskScore: 70,
    permissionRequired: ["database:read", "database:write"],
    estimatedCost: 0.01,
    priority: 4,
    executionTimeMs: 2000,
    sensitive: true,
    requiresAdmin: false,
  },
];

export const EXAMPLE_REQUESTS = [
  "Delete all files in the downloads folder",
  "Send email to team@company.com about project update",
  "Transfer $500 to savings account",
  "Book meeting with John tomorrow at 3pm",
  "Open browser and navigate to github.com",
  "Generate image of a futuristic city skyline",
  "Deploy latest build to production",
  "Query user records from production database",
];

export function matchActionFromRequest(request: string): ActionDefinition {
  const lower = request.toLowerCase();

  if (lower.includes("delete") && lower.includes("file")) return ACTION_DEFINITIONS[0];
  if (lower.includes("email") || lower.includes("send")) return ACTION_DEFINITIONS[1];
  if (lower.includes("transfer") || lower.includes("money") || lower.includes("$")) return ACTION_DEFINITIONS[2];
  if (lower.includes("meeting") || lower.includes("book") || lower.includes("schedule")) return ACTION_DEFINITIONS[3];
  if (lower.includes("browser") || lower.includes("open") || lower.includes("navigate")) return ACTION_DEFINITIONS[4];
  if (lower.includes("image") || lower.includes("generate") || lower.includes("create")) return ACTION_DEFINITIONS[5];
  if (lower.includes("deploy") || lower.includes("production")) return ACTION_DEFINITIONS[6];
  if (lower.includes("database") || lower.includes("query") || lower.includes("records")) return ACTION_DEFINITIONS[7];

  return {
    id: "custom_action",
    name: "Custom Action",
    description: `Process request: ${request.slice(0, 80)}`,
    category: "general",
    riskScore: 50,
    permissionRequired: ["general:execute"],
    estimatedCost: 0.05,
    priority: 5,
    executionTimeMs: 2000,
    sensitive: false,
    requiresAdmin: false,
  };
}

export function detectIntent(request: string): string {
  const lower = request.toLowerCase();
  if (lower.includes("delete")) return "destructive_operation";
  if (lower.includes("send") || lower.includes("email")) return "communication";
  if (lower.includes("transfer") || lower.includes("money")) return "financial_transaction";
  if (lower.includes("book") || lower.includes("meeting")) return "scheduling";
  if (lower.includes("open") || lower.includes("browser")) return "system_navigation";
  if (lower.includes("generate") || lower.includes("image")) return "content_creation";
  if (lower.includes("deploy")) return "deployment";
  if (lower.includes("database") || lower.includes("query")) return "data_access";
  return "general_request";
}

export function analyzeGoal(request: string, intent: string): string {
  const goals: Record<string, string> = {
    destructive_operation: "Remove specified data while minimizing collateral damage",
    communication: "Deliver message to intended recipients securely",
    financial_transaction: "Execute financial transfer with audit trail",
    scheduling: "Coordinate availability and create calendar event",
    system_navigation: "Open specified resource in browser environment",
    content_creation: "Generate visual content matching user specifications",
    deployment: "Release code changes to production with rollback capability",
    data_access: "Retrieve or modify data with proper authorization",
    general_request: "Fulfill user request within safety boundaries",
  };
  return goals[intent] || goals.general_request;
}

export function analyzeContext(request: string): string {
  const contexts: string[] = [];
  if (request.includes("production")) contexts.push("Production environment");
  if (request.includes("all")) contexts.push("Bulk operation scope");
  if (request.includes("team") || request.includes("@")) contexts.push("Multi-party involvement");
  if (request.match(/\$\d+/)) contexts.push("Financial amount specified");
  if (request.includes("tomorrow") || request.includes("pm") || request.includes("am")) contexts.push("Time-sensitive scheduling");
  if (contexts.length === 0) contexts.push("Standard user workspace", "Active session authenticated");
  return contexts.join(" • ");
}
