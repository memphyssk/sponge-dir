# Gosta Labs Demo Runbook

**Date:** 2026-05-17  
**Customer:** Gosta Labs (gostalabs.com)  
**ICP Shape:** A-rollup (healthcare-AI oncology operating system; Espoo, Finland; EUR 7.5M seed)  
**Presenter:** [Your name]

---

## Demo Overview

Gosta Labs is a single-product healthcare-AI company building an oncology operating system for cancer care delivery. This demo uses Sponge to show how an operating layer can surface accounts, risks, and agent-driven monitoring across partner healthcare providers and care settings — automatically synthesized from existing clinical and operational exhaust.

---

## Scene Order and Talking Points

### 1. Launcher

**What the prospect sees:** A simple entry point labeled "Gosta Labs" with 3 clickable scene cards.

**Talking points:**
- "Gosta Labs works with healthcare providers and care networks to implement the oncology operating system. You're managing rollout timelines, clinical integrations, and partner coordination across multiple settings."
- "Sponge learns from your existing email, project tracking, and clinical-ops comms to surface that complexity in one layer — no manual data entry."
- "These three moments show you what that looks like in your world."

**Edge case:** If prospect asks "What data source is this pulling from?", clarify: "In this demo, we're using a frozen snapshot of provider and care-setting data. In a real engagement, Sponge would synthesize from your actual email, Slack, and clinical-ops feeds — while respecting healthcare privacy boundaries."

---

### 2. Portfolio Scene (`/portfolio`)

**Route:** `/portfolio`  
**Title:** "Gosta Labs's partner providers at a glance"  
**Blurb on card:** "A live cross-entity picture of Gosta Labs's healthcare provider partnerships, surfaced from existing exhaust — no manual entry."

**What the prospect sees:** A table or card layout showing healthcare provider entities or care settings ("Northfield Ops" and "Clearway Group" as placeholder provider names in this demo), with implementation status, momentum indicators, and key signals.

**Talking points:**
- "Your product rollout spans multiple healthcare systems. Each system has different EHR integrations, clinical workflows, and go-live timelines."
- "Sponge keeps that portfolio visible without you manually updating a spreadsheet. You see which providers are accelerating, which are at risk, and which have momentum stalling."
- "The signals flow in automatically from your team's emails, Slack, and project tracking — no 'status update' calls required."

**Edge case:** If prospect asks "How do you handle HIPAA / privacy?", respond: "In a real engagement, Sponge would respect your privacy policies — exhaust signals are sanitized to exclude patient data, and access is role-scoped per HIPAA. This demo uses synthetic provider data with no PHI."

---

### 3. Risks Scene (`/risks`)

**Route:** `/risks`  
**Title:** "Implementation risks before they cascade"  
**Blurb on card:** "Risks forming on Gosta Labs's provider partnerships that haven't hit the critical-path yet — surfaced from chats, emails, and signals."

**What the prospect sees:** A risk feed or early-warning list tied to one or more provider partnerships, showing things like "integration delay," "clinical-workflow mismatch," "key stakeholder escalation," etc.

**Talking points:**
- "In healthcare IT rollouts, risks surface late — usually in a steering-committee meeting or a clinical leader's escalation."
- "Sponge catches those signals early: a Slack message saying 'the EHR team hasn't responded in 3 days,' an email with pushback on workflow changes, a note that a key champion left the project."
- "Early visibility = more time to course-correct before it becomes a deal-stopper."

**Edge case:** If prospect says "This seems too early-warning for our comfort," respond: "The risk sensitivity is configurable. You define what counts as a risk in your domain (e.g., 'no activity for 48 hours' vs. 'explicit escalation'), and Sponge flags patterns. You remain the decision-maker on what to action."

---

### 4. Agents Scene (`/agents`)

**Route:** `/agents`  
**Title:** "Monitoring across Gosta Labs's provider partners"  
**Blurb on card:** "Dispatch specialised agents across Gosta Labs's provider partnerships to detect stalls, track clinical-workflow adoption, and surface integration health automatically."

**What the prospect sees:** An agent-dispatch view or automation status showing agent deployments monitoring multiple provider partnerships for specific signals (e.g., "clinical-adoption milestone reached," "EHR integration health check," "go-live readiness").

**Talking points:**
- "Your clinical team and ops team are responsible for tracking adoption and integration health across providers. That's tedious manual checking."
- "Sponge lets you deploy agents that monitor health continuously: 'Has the clinical-workflow training been completed? Are end-users actively using the system? Are there integration errors?' The agent surfaces that data without manual outreach."
- "You define success criteria once per provider; Sponge runs continuous monitoring across all your active rollouts."

**Edge case:** If prospect asks "Can the agents make decisions?", clarify: "In this demo, agents surface signals and flag risks. In a more advanced engagement, Sponge can use LLM synthesis to recommend next steps (e.g., 'clinical staff training is lagging; recommend a refresh session') — but humans always make final decisions."

---

## Launch Command

```bash
pnpm run demo -- --customer=gostalabs
```

This boots the Vite dev server and opens the demo in your browser at `localhost:5173`.

---

## Iterate-Between-Calls Notes

After showing this demo:

1. **Capture prospect reaction:** Did the cross-provider portfolio view resonate? Did the risk-detection moment land for their use case? Which scene drove the most engagement?
2. **Refine talking points:** If they seemed confused about HIPAA / privacy handling, sharpen your explanation for the next call.
3. **Note domain gaps:** This demo uses generic provider names (Northfield Ops, Clearway Group) and generic activity labels. For a follow-up call with Gosta Labs, you'll want to swap these with real healthcare-provider entities and clinical/EHR-specific signals (e.g., "EHR integration testing initiated," "Clinical workflow training completed," "Physician adoption rate: 73%"). Also note the incorrect framing: the demo blurbs say "portfolio companies," but Gosta Labs operates a single product across multiple healthcare settings — not a portfolio of companies. See "Known content-credibility gap" section below.
4. **Document next steps:** Meeting, POC trial, etc.

---

## Presenter-Ready Surface vs. Known Content-Credibility Gap

### Presenter-Ready Surface

**Mechanical safety verdict:** MECHANICAL-PASS

The demo boots cleanly via `pnpm run demo -- --customer=gostalabs`, all 4 scenes render without console errors or navigation glitches, and the browser shows 0 page errors. The rendering flow is stable and presenter-safe for the technical surface (you will not encounter blank screens, crashes, or broken links).

**Reference:** Task 5.4 Rehearsal Capture (`e2e/rehearsal/baselines/gostalabs/`), 2026-05-17. All 4 scenes captured in a single Playwright session with zero render defects.

### Known Content-Credibility Gap

**Do not gloss over this.** The entities and framing shown in this demo are captured-generic and domain-wrong, not tailored to Gosta Labs's healthcare-AI operating model.

**The gap:**
- **Entities shown:** "Northfield Ops" and "Clearway Group," both typed as "deal." In reality, Gosta Labs's entities are healthcare provider partnerships and care settings across a single product (the oncology operating system). These are not "deals" — they are implementation sites and clinical partners. The entity types should reflect provider relationships, not sales stages.
- **Exhaust:** All activity summaries read "Activity update logged for this entity" — identical generic text across every data point. This does not match healthcare-ops exhaust (e.g., "EHR integration testing initiated," "Clinical workflow training completed," "Physician adoption rate updated," "Security audit passed," etc.).
- **Scene framing (DOMAIN-WRONG):** The demo blurbs say "every portfolio companies Gosta Labs is operating." This is factually incorrect and grammatically broken. Gosta Labs is a **single-product healthcare-AI company, not a portfolio operator**. The correct framing is "healthcare provider partnerships where Gosta Labs is deploying the oncology operating system." The "portfolio companies" language makes no sense for Gosta Labs's business model and would immediately signal to the prospect that the demo is generic and not tailored.
- **Grammatical errors:** "every portfolio companies" (should be "all healthcare provider partnerships" or "all care settings"). While cosmetic, it's visible to the prospect and undermines credibility.

**Why this matters:** When you demo this to Gosta Labs, they will immediately notice two things: (1) the entities don't match their provider-partnership model, and (2) the "portfolio companies" framing is wrong — they're not a rollup. A presenter would need to stop and explain ("this is a generic demo; let me tailor it to your healthcare-ops model"). This is a credibility gap that requires **substantive content re-tailoring** before a real sales call — not a cosmetic word-smith or typo fix.

**Per-prospect cleanup record:** See `command-center/product/bet-signals.md` (section "5.3 — gostalabs.com"), rubric anchor SHA `04ac242`. Classification: **substantive cleanup required**. Estimated effort: 40 minutes to re-tailor entities and exhaust to Gosta Labs's healthcare-provider-partnership model and clinical-ops domain, PLUS fix the domain-wrong "portfolio companies" framing.

**Root cause note:** The entity, exhaust, and scene framing are a captured generic fixture (frozen at wave-10 W1). No live host-side Gemini synthesis provider was available in-env to generate prospect-specific entities and domain-correct framing. This is not a per-prospect cleanup cost and not a classifier failure — it is a single environmental gap that is the exact WD-W10-4 boundary (live-Gemini synthesis content quality is unmeasured in-env). Additionally, the weak A-rollup classification confidence (0.5) indicates uncertainty about this prospect's shape, which should be revisited with live research.

### Next Action

**A live-provider synthesis run is the true Bet-2 test** — this is the recommended immediate next milestone.

The demo you have now uses a captured generic fixture (frozen at wave-10 W1). The one unexercised surface is live-provider synthesis: running Sponge's Gemini synthesis step against Gosta Labs's actual public research (website, press releases, funding announcements, clinical partnerships) to emit healthcare-provider entities and clinical/EHR-specific exhaust that matches their domain and corrects the ICP-shape framing.

**Recommended next step (M6 / roadmap signal):** Conduct a live-provider synthesis run for Gosta Labs, generate a live-tailored demo config with correct healthcare-provider-partnership entities and clinical-ops-domain exhaust, and validate that the resulting demo lands credibly on a prospect call. That run is the decisive Bet-2 validation surface that M5 does not exercise (no live provider in-env). Until then, this demo is presenter-safe mechanically but not content-credible without substantive tailoring — and the domain-wrong "portfolio companies" framing must be corrected.

---

## How to Use This Runbook

1. **Before the call:** Read the "Scene Order" section and internalize the talking points for healthcare-provider partnerships and clinical-ops context.
2. **During the demo:** Walk through Launcher → Portfolio → Risks → Agents in that order. Pause after each scene to gauge reaction.
3. **On the "credibility gap" question:** Be direct. Acknowledge that the entities and framing are generic (and that "portfolio companies" is wrong for their model) and frame it as the reason you're here — to understand their healthcare-provider rollout model and clinical-operations flows so the demo can be tailored for a follow-up.
4. **After the call:** Fill out the per-call note (see bet-signals.md § "Per-Call Note Template") and return it to the team within 24 hours.

This is an honest presenter handoff over a known-imperfect demo. Your job is to show the value of Sponge's cross-partner operating layer for healthcare implementations, not to sell a finished product.
