# plan.md — TRENOFIT.AI (PWA) v1

## 1) Objectives
- Deliver a **mobile-first PWA** AI Fitness Coach whose USP is the **AI Fitness Brain** answering “What should I do today?” using user profile + last 7 days logs.
- Ship a **working v1** under the **30-credit** constraint by proving risky integrations early and building the rest via **bulk parallel writes**.
- India-first nutrition experience (seeded Indian foods + portions) and gender-neutral tone throughout.

## 2) Implementation Steps

### Phase 1 — Core POC (Isolation): AI Decision + LLM Chat
**Core = LLM-backed daily decision + contextual coach response.** Must work before app build.
- Websearch (quick): best practices for FastAPI + emergentintegrations + structured JSON outputs + retries/timeouts.
- Create minimal Python scripts (no app UI):
  - `poc_ai_decision.py`: send a mocked user profile + 7-day logs → receive strict JSON decision `{mode, workout_suggestion, nutrition_focus, sleep_focus, reasoning, risks, confidence}`.
  - `poc_ai_chat.py`: short chat with same context → assistant references logs and profile.
- Hardening:
  - enforce JSON schema parsing + fallback “safe plan” if LLM output invalid.
  - token/latency controls (short prompts, capped history).

**Phase 1 user stories (POC validation)**
1. As a user, I want the system to return a clear **Train/Light/Recovery/Rest/Deload** decision in JSON so the UI can render it reliably.
2. As a user, I want the coach to explain “why” using my last 7 days data so I trust the recommendation.
3. As a user, I want the coach to respond safely when data is missing so I still get a plan.
4. As a user, I want consistent macro/hydration guidance so nutrition advice doesn’t contradict goals.
5. As a user, I want answers within a few seconds so the app feels usable daily.

---

### Phase 2 — V1 App Development (No Auth Yet): Build around proven core
Build the full-stack MVP **unauthenticated first** (use a single demo user id) to keep iteration fast; add auth in Phase 3.

**Backend (FastAPI + MongoDB)**
- Data models/collections: `users`, `logs_meals`, `logs_workouts`, `logs_sleep`, `logs_recovery`, `chat_threads`, `daily_decisions`, `food_items`, `exercise_items`.
- Seed scripts:
  - India-first `food_items` (~50 items: roti/chapati, dal, sabzi, rice, idli/dosa, paneer, biryani, curd, chai, etc.) with per-portion macros.
  - basic `exercise_items` (squat/bench/deadlift, rows, presses, cardio).
- Endpoints (MVP):
  - Profile: create/update/get onboarding profile.
  - Logging CRUD-lite: create/list (meals, workouts, sleep, recovery, water quick-add).
  - Derived metrics: recovery score calc, calories/macros totals, hydration totals.
  - AI: `POST /ai/daily-decision` (uses last 7 days) + `POST /ai/chat` (threaded chat).

**Frontend (React + Tailwind + shadcn/ui)**
- Global: dark-first theme, Inter font, rings, 12–16px radii, emerald/coral palette.
- Screens:
  - Conversational onboarding (7-step) → saves profile.
  - Home dashboard: Recovery ring, calorie/macros ring, hydration ring quick add, sleep/steps summary, “Today’s AI Recommendation” card with “Why?” expand.
  - Logging flows: meal search + quick-add, workout logger (sets/reps/weight/RPE), sleep logger, recovery check-in (sliders + simple body soreness map).
  - AI Coach chat (thread list optional; at least one thread) with history.
  - History/stats (simple lists + weekly summaries).
  - Profile page.

**Phase 2 user stories (v1 unauthenticated)**
1. As a user, I want to complete onboarding and see my goal reflected on the dashboard.
2. As a user, I want to tap “What should I do today?” and get a decision + a short plan.
3. As a user, I want to expand “Why?” to see the key factors (sleep, soreness, recent training).
4. As a user, I want to log an Indian meal via search so calories/macros update immediately.
5. As a user, I want to ask the AI Coach about soreness and get advice tied to my recent logs.
6. As a user, I want to log sleep + recovery check-in so my recovery ring recalculates.

**End of Phase 2**
- Run `testing_agent_v3` E2E on the unauthenticated core flow; fix all blockers.

---

### Phase 3 — Add Auth (Email/Password + Google) + Data Isolation
Add authentication after core UX is stable.

**Backend/Auth**
- Implement email/password JWT auth.
- Integrate **Emergent Managed Google Auth** redirect flow.
- Associate all records with `user_id`; migrate demo data handling.

**Frontend/Auth**
- Auth screens: sign up, sign in, Google sign-in button, logout.
- Post-login routing: if onboarding incomplete → onboarding; else → dashboard.

**Phase 3 user stories (authenticated MVP)**
1. As a user, I want to sign up with email/password and keep my data private.
2. As a user, I want to sign in with Google and have my name/email prefilled.
3. As a user, I want my logs and AI history to persist across devices.
4. As a user, I want to be redirected to onboarding if my profile is incomplete.
5. As a user, I want to log out and ensure another user can’t see my data.

**End of Phase 3**
- Run `testing_agent_v3` E2E on authenticated workflows; fix regressions.

---

### Phase 4 — Polish (Within remaining budget): Gamification Light + UX Tightening
- Streak + XP (simple rules): daily check-in/logging actions award XP; streak counts.
- Improve dashboard microcopy, loading/empty states, and “safe plan” when logs missing.
- Performance: cache daily decision for the day; debounce food search.

**Phase 4 user stories (polish)**
1. As a user, I want to earn XP for completing daily basics so I stay motivated.
2. As a user, I want my streak to continue when I do a minimal check-in.
3. As a user, I want empty states to guide me on what to log next.
4. As a user, I want the daily decision to load instantly if already generated today.
5. As a user, I want consistent India-first portion guidance so logging feels natural.

**End of Phase 4**
- Run `testing_agent_v3` final pass; fix issues.

## 3) Next Actions
- Implement Phase 1 POC scripts (LLM decision + chat) and validate strict JSON parsing.
- Draft backend schemas + seed datasets (India-first foods, exercises).
- Bulk-build Phase 2: backend endpoints + frontend screens in minimal parallel write calls.

## 4) Success Criteria
- POC: AI decision + chat return valid structured outputs reliably with fallbacks.
- v1 UX: onboarding → dashboard → daily decision → meal/workout/sleep/recovery logs → AI coach chat all work end-to-end.
- India-first nutrition: seeded foods searchable + usable portions; macros roll up correctly.
- Auth: email/password + Google sign-in; user data isolated.
- Testing: all Phase 2–4 user stories pass in E2E runs; no critical console/API errors.
- Delivery stays within the **30-credit** budget by minimizing agent calls and using bulk writes.

---

## Status: v1 COMPLETE (Phase 2 done)

**Testing results (iteration_1.json):**
- Backend: 100% (26/26) — all endpoints working
- Frontend: 95% (45/47) — zero critical bugs
- AI Daily Decision engine returns structured India-first plans
- AI Coach chat sends & receives contextual replies with thread persistence

**Delivered in v1:**
- Auth: email/password + Emergent Managed Google Sign-In
- Conversational 8-step onboarding
- Dashboard: recovery ring, AI Daily Decision with expandable "Why?", calorie/water/protein rings, quick water actions, sleep summary, quick actions
- AI Coach chat with full user context (profile + recent logs)
- Meal logger with 50-item India-first food DB + custom entry + portions
- Workout logger with 20 exercises + sets/reps/RPE + rest timer + localStorage persistence
- Sleep, Recovery (body check-in), Weight logging
- History views, Profile editing, XP + Streak gamification
- Medical disclaimer accessible
- Dark-first premium wellness-tech design (emerald + coral)

**Deferred to future phases:**
- AI photo calorie scan (Gemini vision)
- Wearable integrations (Apple Health, Google Fit)
- Life-Aware modes UI (Travel, Time-crunched, Sick)
- Friend-circle social features
- Premium paywall + 7-14 day trial
- PWA install prompt + offline sync
