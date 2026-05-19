# Go Autonomous Demo Runbook

**Date:** 2026-05-17  
**Customer:** Go Autonomous (goautonomous.io)  
**ICP Shape:** B-complex-enterprise (autonomous-commerce / industrial sales-order automation)  
**Presenter:** [Your name]

---

## Demo Overview

Go Autonomous automates complex sales-order workflows for industrial manufacturers (public customers: Hempel, Danfoss, Nilfisk, Velux, Grundfos). This demo uses Sponge to show how a single operating layer can surface accounts, deals, and cross-account processes in real time from existing business exhaust — no manual data entry required.

---

## Scene Order and Talking Points

### 1. Launcher

**What the prospect sees:** A simple entry point labeled "Go Autonomous" with 3 clickable scene cards.

**Talking points:**
- "Sponge learns from existing Slack, email, CRM, and project-tracking exhaust in your org — no API integration or manual data work upfront."
- "These three moments show you what that looks like in your world."

**Edge case:** If prospect asks "What data source is this pulling from?", clarify: "In this demo, we're using a frozen snapshot of account and deal data. In a real engagement, Sponge synthesizes from your actual email, Slack, and CRM feeds."

---

### 2. Portfolio Scene (`/portfolio`)

**Route:** `/portfolio`  
**Title:** "Go Autonomous's portfolio at a glance"  
**Blurb on card:** "A live cross-entity picture of all accounts and deals Go Autonomous is operating, surfaced from existing exhaust — no manual entry."

**What the prospect sees:** A table or card layout showing "Northfield Ops" (account), "Clearway Group" (project), and "Vantage Partners" (deal) with status badges and trajectory indicators.

**Talking points:**
- "Every quarter you have accounts in various stages — some accelerating, some stable, some at risk. Sponge keeps that picture fresh without you typing it into a spreadsheet."
- "See how the type and status flow in from your email / Slack / CRM signals automatically."
- "Here, 'Northfield Ops' shows as an active account accelerating; 'Clearway Group' is a stable project; 'Vantage Partners' is an accelerating deal."

**Edge case:** If prospect asks "Why only 3 entities?", respond: "This is a curated demo snapshot. In production, Sponge surfaces every account and deal your team is tracking, prioritized by momentum and risk signals."

---

### 3. Risks Scene (`/risks`)

**Route:** `/risks`  
**Title:** "Risks before they reach Go Autonomous's forecast"  
**Blurb on card:** "Risks forming on Go Autonomous's accounts and deals that haven't hit the forecast yet — surfaced from chats, emails, and signals."

**What the prospect sees:** A feed of risk signals or an early-warning list tied to one or more of the portfolio entities.

**Talking points:**
- "In your sales org, risks surface late — in a forecast call, in a rep's off-hand Slack message, buried in an email thread."
- "Sponge catches those signals before they hit your forecast, so you can respond while you still have time."
- "Risks aren't another tool to update; they flow in from the conversations and updates your reps are already having."

**Edge case:** If prospect says "How does Sponge know what's a risk?", explain: "Sponge learns your risk language — terms like 'delayed shipment,' 'technical blocker,' 'key contact resigned' — from your team's ongoing comms. It then alerts on those patterns."

---

### 4. Processes Scene (`/processes`)

**Route:** `/processes`  
**Title:** "Cross-team processes tracked end-to-end at Go Autonomous"  
**Blurb on card:** "A structured process spanning Go Autonomous's accounts and deals, tracked end-to-end with a full audit trail."

**What the prospect sees:** A timeline or workflow view showing stages (e.g., "discovered," "qualified," "negotiation," "closed") tied to one or more entities, with comments, documents, or stakeholder assignments visible.

**Talking points:**
- "Your sales team runs deals in parallel. Each rep has a mental model of where their deal sits — but you don't."
- "Sponge makes that model visible. Here you see a process spanning multiple accounts: who moved it forward, when, and what happened. No status-update meetings needed."
- "The audit trail is automatic — no manually updated stage fields."

**Edge case:** If prospect asks "How does this differ from Salesforce?", respond: "Salesforce is the funnel. Sponge is the operating surface — it pulls signal from all your comms (Slack, email, docs) across every entity, giving you a real-time view without reps manually advancing stages."

---

## Launch Command

```bash
pnpm run demo -- --customer=goautonomous
```

This boots the Vite dev server and opens the demo in your browser at `localhost:5173`.

---

## Iterate-Between-Calls Notes

After showing this demo:

1. **Capture prospect reaction:** Did they find the cross-entity portfolio view valuable? Did the risk-detection moment land? Which scene got the most engagement?
2. **Refine talking points:** If they seemed confused about data sources, sharpen your explanation for the next call.
3. **Note domain gaps:** This demo uses generic account/deal entities (Northfield Ops, Clearway Group). For a follow-up call with Go Autonomous, you'll want to swap these with their real customer names and deal stages to make the demo land credibly. See "Known content-credibility gap" section below.
4. **Document next steps:** Meeting, POC trial, etc.

---

## Presenter-Ready Surface vs. Known Content-Credibility Gap

### Presenter-Ready Surface

**Mechanical safety verdict:** MECHANICAL-PASS

The demo boots cleanly via `pnpm run demo -- --customer=goautonomous`, all 4 scenes render without console errors or navigation glitches, and the browser shows 0 page errors. The rendering flow is stable and presenter-safe for the technical surface (you will not encounter blank screens, crashes, or broken links).

**Reference:** Task 5.4 Rehearsal Capture (`e2e/rehearsal/baselines/goautonomous/`), 2026-05-17. All 4 scenes captured in a single Playwright session with zero render defects.

### Known Content-Credibility Gap

**Do not gloss over this.** The entities and data shown in this demo are captured-generic, not tailored to Go Autonomous's actual business domain.

**The gap:**
- **Entities shown:** "Northfield Ops" (account), "Clearway Group" (project), "Vantage Partners" (deal). These are generic B2B placeholder names. They do NOT reflect Go Autonomous's actual customer base (e.g., industrial manufacturers like Hempel, Danfoss, Nilfisk, Velux, Grundfos) or Go Autonomous's order-automation domain.
- **Exhaust:** All activity summaries read "Activity update logged for this entity" — identical generic text across all data points. This does not match Go Autonomous's domain-specific exhaust (e.g., shipment confirmations, order-fulfillment stage changes, manufacturing integration signals).
- **Scene blurbs:** Minor grammatical errors: "every accounts and deals Go Autonomous is operating" (should be "all accounts and deals"). While cosmetic, these are visible to the prospect.

**Why this matters:** When you demo this to Go Autonomous in front of their team, they will notice the entities don't match their real business. A presenter would need to explain or improvise ("these are placeholder names for the demo"). This is a credibility gap that requires **substantive content re-tailoring** before a real sales call — not a cosmetic word-smith or typo fix.

**Per-prospect cleanup record:** See `command-center/product/bet-signals.md` (section "5.1 — goautonomous.io"), rubric anchor SHA `04ac242`. Classification: **substantive cleanup required**. Estimated effort: 30–45 minutes to re-tailor entities and scene blurbs to Go Autonomous's industrial-autonomous-commerce domain.

### Next Action

**A live-provider synthesis run is the true Bet-2 test** — this is the recommended immediate next milestone.

The demo you have now uses a captured generic fixture (frozen at wave-10 W1). The one unexercised surface is live-provider synthesis: running Sponge's Gemini synthesis step against Go Autonomous's actual public research (website, funding announcements, customer case studies) to emit entities and context-specific exhaust that matches their domain.

**Recommended next step (M6 / roadmap signal):** Conduct a live-provider synthesis run for Go Autonomous, generate a live-tailored demo config, and validate that the resulting entities/exhaust land credibly on a prospect call. That run is the decisive Bet-2 validation surface that M5 does not exercise (no live provider in-env). Until then, this demo is presenter-safe mechanically but not content-credible without substantive tailoring.

---

## How to Use This Runbook

1. **Before the call:** Read the "Scene Order" section and internalize the talking points.
2. **During the demo:** Walk through Launcher → Portfolio → Risks → Processes in that order. Pause after each scene to gauge reaction.
3. **On the "credibility gap" question:** Be direct. Acknowledge that the entities are generic and frame it as the reason you're here — to understand their domain so the demo can be tailored for a follow-up.
4. **After the call:** Fill out the per-call note (see bet-signals.md § "Per-Call Note Template") and return it to the team within 24 hours.

This is an honest presenter handoff over a known-imperfect demo. Your job is to show the value of Sponge's operating layer, not to sell a finished product.
