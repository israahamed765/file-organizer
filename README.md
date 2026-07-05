# AI Decision Engine

An intelligent Decision Engine dashboard that demonstrates how autonomous AI systems think before executing any action. This is **not a chatbot** — it's a rule-based decision pipeline that knows when to act, when to stop, and when to ask for user confirmation.

## Features

- **13-Stage Decision Pipeline** — Intent detection, context analysis, memory retrieval, risk assessment, permission checks, confidence scoring, and more
- **Decision Simulator** — Enter requests and watch the AI think through every step in real-time
- **Rule Engine** — Approve, reject, or request confirmation based on risk, permissions, and confidence thresholds
- **Confidence & Risk Engines** — Multi-factor scoring with animated radial gauges
- **Permission Engine** — Role-based access control with admin approval workflows
- **Memory System** — Short-term, long-term, semantic, and working memory visualization
- **Analytics Dashboard** — Charts for decision patterns, risk distribution, and performance metrics
- **Decision History** — Search, filter, and export decision logs

## Tech Stack

- Next.js 15 (App Router)
- React 19
- TypeScript
- Tailwind CSS
- Framer Motion
- Recharts
- Radix UI (Shadcn-style components)

## Getting Started

```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) in your browser.

## Pages

| Route | Description |
|-------|-------------|
| `/` | Landing page with hero, features, and pipeline overview |
| `/dashboard` | Real-time decision dashboard with timeline and details |
| `/simulator` | Interactive decision simulator |
| `/history` | Decision log history with search and export |
| `/analytics` | Charts and performance metrics |
| `/settings` | Engine configuration and permissions |

## Decision Rules

```
IF Risk > 80          → Reject
IF Permission == false → Reject
IF Confidence < 90     → Ask User Confirmation
IF Safe && Permission && Confidence > 90 → Approve
```

## Architecture

```
src/
├── app/              # Next.js pages
├── components/       # UI, charts, pipeline, dashboard
├── context/          # React Context for global state
├── data/             # Action definitions and mock data
├── hooks/            # Custom React hooks
├── lib/engines/      # Decision, confidence, risk, permission engines
└── types/            # TypeScript type definitions
```
