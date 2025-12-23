# PRD v0.1 (MVP) — Marketplace Unified Inbox (Mirakl/Octopia)

## 1. Background & Problem Statement
Target users include cross-border sellers and marketplace partner teams who currently juggle multiple marketplace inboxes. Key pain points:
- **Fragmented messaging:** Switching between marketplace portals and email creates overhead.
- **Lack of context:** Order, product, and logistics details are missing when replying.
- **No collaboration or tracking:** Assignment, internal notes, tags, and statuses are absent.
- **Limited automation:** Weak routing rules, templates, and bulk actions.
- **Low operational visibility:** No clear response/resolve metrics or SLA risk tracking.

## 2. Product Goal (MVP)
Deliver an end-to-end workflow on a single marketplace instance (Mirakl or Octopia): pull messages → create tickets → reply from a unified inbox → sync back to the platform → support assignment, status changes, and tracking.

### Success Criteria
- After connecting a store, historical messages (recent *N* days) appear within 5 minutes and keep updating incrementally.
- Replies to any conversation are received on the marketplace side (attachments planned later).
- Ticket status and assignee changes are auditable.
- Inbox supports basic filters (status, assignee, platform/store, time).

## 3. Users & Roles
- **Owner/Admin:** Creates workspace, connects stores, manages agents, sets basic rules.
- **Agent:** Handles tickets, replies, tags, changes status, leaves internal notes. MVP only distinguishes Admin vs. Agent.

## 4. Core Object Model
- **Ticket:** Container for a customer thread.
- **Message:** Each platform message, agent reply, or internal note in the thread.
- **Customer:** Mapped from platform identifiers; store even minimal data (nickname/ID).
- **Order Context:** Order/product/logistics/store details (capture whatever the platform exposes).
- **Store:** Authorization connection plus sync configuration.
- **Agent/Assignment:** Ticket ownership.
- **Status:** `OPEN` / `PENDING` / `SOLVED` (MVP).
- **Tag:** Manual tagging for organization and retrieval.

These foundations enable future rules, SLA, smart inbox, reporting, and AI features.

## 5. Key User Flows (MVP)
### 5.1 Store Onboarding (Admin)
1. Create workspace.
2. Add store (Mirakl/Octopia), provide API credentials and shop identifiers.
3. Select sync range (last 7/30/90 days).
4. Start sync with progress and retry guidance.

**Acceptance:**
- Connection saved successfully.
- Sync status visible (not started/in progress/success/failed).
- Failures show clear errors (permissions, parameters, network).

### 5.2 Inbox Handling (Agent)
- Inbox list sorted by latest message time.
- Ticket detail view: left thread, right order context when available.
- Reply to platform; internal notes stay internal.
- Change status `OPEN → PENDING/SOLVED`.
- Assign to an agent.

**Acceptance:**
- Replies visible both locally and on the platform.
- Internal notes excluded from platform.
- Status and assignment changes logged.

## 6. Feature Requirements (by Epic)
- **Epic A: Workspace & Accounts**
  - A1 Login (email+password or single admin key).
  - A2 Member management (Admin invites/creates Agents).
  - A3 Basic audit log (status/assignment/notes changes).
- **Epic B: Marketplace Integration** (MVP single platform type)
  - B1 Store credential input and validation.
  - B2 Historical message pull (time window).
  - B3 Incremental sync (polling recommended for MVP).
  - B4 Send replies to marketplace.
  - B5 Retrieve order context (order ID, SKU, logistics, etc.).
- **Epic C: Inbox & Ticket**
  - C1 Inbox list (pagination, sorting).
  - C2 Ticket detail (thread view).
  - C3 Reply (text).
  - C4 Internal note.
  - C5 Status transitions.
  - C6 Assignment.
  - C7 Search/filter (status, assignee, store, time).
- **Epic D: Content Assets (optional but recommended)**
  - D1 Reply templates (macros) insertable into the reply box.

## 7. Data & Sync Principles (MVP)
- **Idempotency:** Use `platform_message_id` to avoid duplicates.
- **Consistency first:** Allow delay (1–3 minute polling) but no misses.
- **Observability:** Each store has sync logs (attempts, success rate, failure reasons).
- **Rate limiting:** Throttle platform API and retry with backoff.

## 8. Non-Functional Requirements
- Security: Encrypt platform tokens; least privilege.
- GDPR: Support export/delete of customer data (document now, implement later if needed).
- Performance: Inbox list <1s at ~1k tickets.
- Reliability: Failed sync jobs auto-retry and are manually rerunnable.

## 9. Metrics (minimum)
- Ticket volume (by store/platform).
- First response time (define "first response" metric).
- Time to resolution.
- Backlog by status (OPEN/PENDING). MVP stores metrics for future reporting.
