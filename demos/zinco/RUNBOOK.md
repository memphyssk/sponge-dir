# Zinco Demo Runbook

**Date:** 2026-05-17  
**Customer:** Zinco (zinco.ai)  
**ICP Shape:** C-multi-client-agency (Spanish multi-client financial-advisory — accounting, tax, payroll for SME clients)  
**Presenter:** [Your name]

---

## Demo Overview

Zinco manages accounting, tax, and payroll services for dozens of SME clients. This demo uses Sponge to show how a single operating layer can dispatch work across client projects, track agent-driven analysis, and maintain structured processes end-to-end from existing business exhaust — no manual entry required.

---

## Scene Order and Talking Points

### 1. Launcher

**What the prospect sees:** A simple entry point labeled "Zinco" with 3 clickable scene cards.

**Talking points:**
- "Your team coordinates across dozens of client engagements. Each client is a separate project; each project has its own accounting, tax, and payroll workflows."
- "Sponge learns from your existing Slack, email, and project-management exhaust to surface that complexity in one operating layer."
- "These three moments show you what that looks like in your world."

**Edge case:** If prospect asks "What data source is this pulling from?", clarify: "In this demo, we're using a frozen snapshot of client project and task data. In a real engagement, Sponge synthesizes from your actual email, Slack, and project-tracking feeds."

---

### 2. Tasks Scene (`/tasks`)

**Route:** `/tasks`  
**Title:** "Task dispatch across Zinco's entities"  
**Blurb on card:** "Dispatching work across Zinco's client projects with the underlying exhaust attached — not a Slack one-liner."

**What the prospect sees:** A dispatch or task-assignment view showing tasks or work items tied to multiple client projects (in this demo: "Northfield Ops" and "Clearway Group" as placeholder clients), with participant names, due dates, and summaries.

**Talking points:**
- "Your team gets tasks scattered across email, Slack, and your project tool. You don't have a central view of who's doing what across clients."
- "Sponge captures task dispatch automatically from your team's comms and keeps the full context attached — the thread, the decision, the deadline."
- "Here you see multiple tasks across two client projects. The underlying exhaust shows you not just 'Task X is due Friday' but the full conversation that led to it."

**Edge case:** If prospect says "We already use [Jira / Asana / Monday]", respond: "Those tools are great for single-project tracking. Sponge gives you a multi-client dispatch surface — pulling from all your comms (email, Slack, docs) so you see work across your whole book of business, not just one tool's view."

---

### 3. Agents Scene (`/agents`)

**Route:** `/agents`  
**Title:** "Agents working across Zinco's entities"  
**Blurb on card:** "Dispatch specialised agents across Zinco's client projects to detect stalls, summarize momentum, and route tasks automatically."

**What the prospect sees:** An agent-dispatch view or automation status showing agent deployments (or simulated agents) watching over multiple client projects for specific signals (e.g., "stall detection," "momentum summary," "escalation routing").

**Talking points:**
- "You have domain experts — tax specialists, accounting leads, payroll specialists — who spend time manually scanning each client project to spot problems."
- "Sponge lets you deploy agents that do that scanning automatically. An agent can watch for 'a tax filing is due but the client hasn't sent documents' or 'momentum has dropped on the Q2 audit' and flag it for your team."
- "You define the agent rules once per client engagement type; Sponge runs them continuously across all your clients."

**Edge case:** If prospect asks "Are these AI agents?", clarify: "They're rule-based automations that you configure. In a real engagement, Sponge can also use LLM synthesis to detect more subtle signals (e.g., 'the client tone shifted — something's wrong'), but the core dispatch is deterministic rule-based."

---

### 4. Processes Scene (`/processes`)

**Route:** `/processes`  
**Title:** "Cross-client processes tracked end-to-end at Zinco"  
**Blurb on card:** "A structured process spanning Zinco's client projects, tracked end-to-end with a full audit trail."

**What the prospect sees:** A timeline or workflow view showing a process (e.g., "Q2 Tax Filing," "Annual Audit Kickoff") that spans multiple client engagements, with stages, stakeholders, and full audit trail visible.

**Talking points:**
- "A quarterly tax filing isn't just one client — it's a process you run across dozens of clients in parallel, each at a different stage."
- "Sponge makes that parallelism visible. Here you see a tax-filing process spanning two clients: one is in 'document collection,' the other in 'filing review.' You can see who touched what, when, and why."
- "No status-update emails, no manual stage advancement. The process state is automatically inferred from your team's actual work."

**Edge case:** If prospect asks "How do you prevent data mixing across clients?", respond: "Each client is a separate entity in Sponge. Processes are scoped to a client or a cross-client task (like 'annual compliance'). Your team's permissions determine what they can see."

---

## Launch Command

```bash
pnpm run demo -- --customer=zinco
```

This boots the Vite dev server and opens the demo in your browser at `localhost:5173`.

---

## Iterate-Between-Calls Notes

After showing this demo:

1. **Capture prospect reaction:** Which scene resonated most? Did the multi-client dispatch concept land? Did they ask about agent customization?
2. **Refine talking points:** If they seemed skeptical about automation, sharpen your explanation of rule-based agent dispatch for the next call.
3. **Note domain gaps:** This demo uses generic client project names (Northfield Ops, Clearway Group) and generic activity labels ("Activity update logged for this entity"). For a follow-up call with Zinco, you'll want to swap these with their real client engagements and accounting-specific exhaust (e.g., "Tax filing documents received," "Q2 payroll reconciliation complete"). See "Known content-credibility gap" section below.
4. **Document next steps:** Meeting, POC trial, etc.

---

## Presenter-Ready Surface vs. Known Content-Credibility Gap

### Presenter-Ready Surface

**Mechanical safety verdict:** MECHANICAL-PASS

The demo boots cleanly via `pnpm run demo -- --customer=zinco`, all 4 scenes render without console errors or navigation glitches, and the browser shows 0 page errors. The rendering flow is stable and presenter-safe for the technical surface (you will not encounter blank screens, crashes, or broken links).

**Reference:** Task 5.4 Rehearsal Capture (`e2e/rehearsal/baselines/zinco/`), 2026-05-17. All 4 scenes captured in a single Playwright session with zero render defects.

### Known Content-Credibility Gap

**Do not gloss over this.** The entities and data shown in this demo are captured-generic, not tailored to Zinco's actual financial-advisory domain.

**The gap:**
- **Entities shown:** "Northfield Ops" and "Clearway Group," both typed as "deal." In reality, Zinco's entities are SME client engagements across accounting, tax, and payroll — not generic "deals." The entity types should reflect client relationships and service lines, not deal stages.
- **Exhaust:** All activity summaries read "Activity update logged for this entity" — identical generic text across every data point. This does not match Zinco's domain-specific exhaust (e.g., "Tax filing documents submitted," "Q2 payroll reconciliation complete," "Audit scope agreed with client," etc.). Financial-advisory work produces domain-specific signals that this demo does not show.
- **Scene framing:** The demo frames work dispatch and agent automation in generic terms. It does not map to Zinco's specific operating model: managing compliance deadlines, client communications, service-delivery phases for tax/payroll/accounting engagements.

**Why this matters:** When you demo this to Zinco, they will immediately ask "These are supposed to be our clients?" The entity names and exhaust signals do not match their financial-advisory operating model. A presenter would need to explain or improvise. This is a credibility gap that requires **substantive content re-tailoring** before a real sales call — not a cosmetic word-smith or typo fix.

**Per-prospect cleanup record:** See `command-center/product/bet-signals.md` (section "5.2 — zinco.ai"), rubric anchor SHA `04ac242`. Classification: **substantive cleanup required**. Estimated effort: ~30 minutes to re-tailor entities and exhaust to Zinco's multi-client advisory engagements and financial-advisory service-delivery context.

**Root cause note:** The entity and exhaust content is a captured generic fixture (frozen at wave-10 W1). No live host-side Gemini synthesis provider was available in-env to generate prospect-specific entities and context. This is not a per-prospect cleanup cost and not a classifier failure — it is a single environmental gap that is the exact WD-W10-4 boundary (live-Gemini synthesis content quality is unmeasured in-env).

### Next Action

**A live-provider synthesis run is the true Bet-2 test** — this is the recommended immediate next milestone.

The demo you have now uses a captured generic fixture (frozen at wave-10 W1). The one unexercised surface is live-provider synthesis: running Sponge's Gemini synthesis step against Zinco's actual public research (website, case studies, service offerings, team pages) to emit client entities and accounting/tax/payroll-specific exhaust that matches their domain.

**Recommended next step (M6 / roadmap signal):** Conduct a live-provider synthesis run for Zinco, generate a live-tailored demo config with real client-engagement entities and financial-advisory-domain exhaust, and validate that the resulting demo lands credibly on a prospect call. That run is the decisive Bet-2 validation surface that M5 does not exercise (no live provider in-env). Until then, this demo is presenter-safe mechanically but not content-credible without substantive tailoring.

---

## How to Use This Runbook

1. **Before the call:** Read the "Scene Order" section and internalize the talking points for multi-client work dispatch and financial-advisory context.
2. **During the demo:** Walk through Launcher → Tasks → Agents → Processes in that order. Pause after each scene to gauge reaction.
3. **On the "credibility gap" question:** Be direct. Acknowledge that the entities and exhaust are generic and frame it as the reason you're here — to understand their client engagement model and service delivery flows so the demo can be tailored for a follow-up.
4. **After the call:** Fill out the per-call note (see bet-signals.md § "Per-Call Note Template") and return it to the team within 24 hours.

This is an honest presenter handoff over a known-imperfect demo. Your job is to show the value of Sponge's multi-client dispatch and process-tracking layers, not to sell a finished product.
