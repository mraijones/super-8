# Nexus AI - Product Requirements Document

## Original Problem Statement
Build an AI workforce platform ("Nexus AI") where users can:
1. Subscribe for $99/month to access the platform
2. Hire individual AI employees at their listed rates ($150-600/mo each)
3. Assign tasks to hired employees
4. Receive AI-generated results

## Business Model
- **Platform Fee:** $99/month subscription required to access the platform
- **Employee Rates:** Each AI employee has an individual monthly rate ($160-$240/mo based on role)
- **30-Day Lock-in:** Hired employees require a 30-day minimum commitment
- **Owner Discount:** Code `OWNER2024` provides 100% discount for platform owner

## Architecture

### Tech Stack
- **Frontend:** Vite + React 19 + TypeScript
- **Styling:** Tailwind CSS + Shadcn/UI
- **Database:** Supabase (PostgreSQL)
- **Authentication:** Supabase Auth
- **Payments:** Stripe (Subscriptions)
- **AI Integration:** Google Gemini API
- **Hosting:** Cloudflare Pages (production)

### Key Files
- `/app/src/pages/Dashboard.tsx` - Main dashboard with subscription gate
- `/app/src/pages/Checkout.tsx` - Subscription checkout with discount codes
- `/app/src/pages/HireEmployee.tsx` - Employee hiring interface
- `/app/src/pages/CreateTask.tsx` - Task assignment UI
- `/app/src/lib/db.ts` - Database helper functions
- `/app/src/lib/auth.tsx` - Authentication context
- `/app/api/create-checkout-session.ts` - Stripe checkout API

### Database Schema
Tables (defined in `/app/supabase/migrations/`):
- `profiles` - User profiles with subscription status
- `hired_employees` - Tracks which employees users have hired
- `tasks` - Task assignments and results
- `ai_employees` - AI employee definitions
- `discount_codes` - Promotional codes (includes OWNER2024)

## What's Been Implemented

### Phase 1: Core Infrastructure ✅
- [x] Landing page with AI workforce messaging
- [x] User authentication (login/signup)
- [x] Employee directory with 60+ AI employees
- [x] Basic dashboard layout

### Phase 2: Subscription System ✅
- [x] $99/month subscription flow
- [x] Stripe Checkout integration
- [x] Discount code system (OWNER2024 = 100% off)
- [x] Subscription gate on dashboard
- [x] Profile management with subscription status

### Phase 3: Hire Flow ✅
- [x] Employee hiring interface
- [x] Database integration for hired_employees
- [x] "Hired" badge on already-hired employees
- [x] Subscription check before hiring

### Phase 4: Task System ✅
- [x] Task creation UI
- [x] Assignment to hired employees
- [x] Priority and run mode settings
- [x] Task listing in dashboard

## Pending: Database Setup Required

The Supabase migrations need to be run. Execute these SQL files in Supabase SQL Editor:

1. `/app/supabase/migrations/001_create_tasks_and_employees.sql`
2. `/app/supabase/migrations/002_add_profile_auto_run.sql`
3. `/app/supabase/migrations/003_add_more_ai_employees.sql`
4. `/app/supabase/migrations/004_hire_fire_subscription_system.sql`
5. `/app/supabase/migrations/005_hired_employees_and_profiles.sql`

## Remaining Tasks (P0-P2)

### P0 - Critical
- [ ] Run Supabase migrations to enable all features
- [ ] Test end-to-end: Subscribe → Hire → Create Task flow
- [ ] Implement AI task execution (Gemini integration for actual task completion)

### P1 - High Priority
- [ ] Switch Stripe from TEST to LIVE mode
- [ ] Set up Stripe webhook for subscription events
- [ ] Add task result display

### P2 - Nice to Have
- [ ] Custom domain setup
- [ ] Email notifications
- [ ] Admin dashboard
- [ ] Analytics and reporting

## Environment Variables

Required in `.env`:
```
VITE_SUPABASE_URL=your_supabase_url
VITE_SUPABASE_ANON_KEY=your_supabase_anon_key
VITE_STRIPE_PUBLISHABLE_KEY=your_stripe_publishable_key
STRIPE_SECRET_KEY=your_stripe_secret_key
VITE_GEMINI_API_KEY=your_gemini_api_key
```

## Testing

### Test Credentials
- **Stripe Test Card:** 4242 4242 4242 4242
- **Expiry:** Any future date (12/30)
- **CVC:** Any 3 digits (123)
- **Owner Discount Code:** OWNER2024

### Test Report
See `/app/test_reports/iteration_1.json` - 95% success rate on frontend tests.

## Deployment

### Cloudflare Pages
The app is configured for Cloudflare Pages deployment:
- Build command: `yarn build`
- Output directory: `dist`
- Node version: 20.x

### Environment Variables for Production
Set these in Cloudflare Pages dashboard:
- All `VITE_*` variables from `.env`
- `STRIPE_SECRET_KEY` for API functions

---

Last Updated: February 22, 2026
