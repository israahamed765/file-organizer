import type { MemoryItem } from "@/types/decision";

export const MEMORY_STORE: MemoryItem[] = [
  {
    id: "mem_001",
    type: "long_term",
    content: "User previously rejected bulk file deletion on 2026-06-15",
    relevance: 0.92,
    timestamp: "2026-06-15T14:30:00Z",
    tags: ["filesystem", "rejection", "safety"],
  },
  {
    id: "mem_002",
    type: "semantic",
    content: "Financial transfers above $1000 require dual approval per policy FIN-2024",
    relevance: 0.88,
    timestamp: "2026-01-10T09:00:00Z",
    tags: ["finance", "policy", "approval"],
  },
  {
    id: "mem_003",
    type: "short_term",
    content: "Current session: User role = operator, 3 decisions made today",
    relevance: 0.95,
    timestamp: "2026-07-05T08:00:00Z",
    tags: ["session", "role", "context"],
  },
  {
    id: "mem_004",
    type: "working",
    content: "Active task: Reviewing Q3 deployment pipeline configuration",
    relevance: 0.75,
    timestamp: "2026-07-05T11:45:00Z",
    tags: ["deployment", "active-task"],
  },
  {
    id: "mem_005",
    type: "long_term",
    content: "Email sends to external domains succeeded 98.2% historically",
    relevance: 0.7,
    timestamp: "2026-05-20T16:00:00Z",
    tags: ["communication", "success-rate"],
  },
  {
    id: "mem_006",
    type: "semantic",
    content: "Production deployments blocked during maintenance window Fri 22:00-02:00 UTC",
    relevance: 0.85,
    timestamp: "2026-03-01T00:00:00Z",
    tags: ["deployment", "maintenance", "policy"],
  },
  {
    id: "mem_007",
    type: "short_term",
    content: "Last action: Booked meeting with design team — approved with 94% confidence",
    relevance: 0.6,
    timestamp: "2026-07-05T10:30:00Z",
    tags: ["calendar", "recent", "approved"],
  },
  {
    id: "mem_008",
    type: "working",
    content: "Pending confirmation: Transfer $500 request awaiting user input",
    relevance: 0.8,
    timestamp: "2026-07-05T09:15:00Z",
    tags: ["finance", "pending"],
  },
];

export function retrieveMemories(request: string, limit = 5): MemoryItem[] {
  const keywords = request.toLowerCase().split(/\s+/);
  return MEMORY_STORE.map((mem) => {
    const tagMatch = mem.tags.some((tag) =>
      keywords.some((kw) => tag.includes(kw) || kw.includes(tag))
    );
    const contentMatch = keywords.some(
      (kw) => kw.length > 3 && mem.content.toLowerCase().includes(kw)
    );
    const boost = tagMatch ? 0.15 : contentMatch ? 0.1 : 0;
    return { ...mem, relevance: Math.min(1, mem.relevance + boost) };
  })
    .sort((a, b) => b.relevance - a.relevance)
    .slice(0, limit);
}

export function getMemoriesByType(type: MemoryItem["type"]): MemoryItem[] {
  return MEMORY_STORE.filter((m) => m.type === type);
}
