# MySpace ୨୧ — Personal Life Management Platform

> *"Your life, your goals, your little world."*  
> **MySpace ୨୧ — A little space for your big dreams.**

A full-stack personal productivity, lifestyle, wellness, study, career, and journaling web application built with React, TypeScript, Tailwind CSS, Motion, Node.js, Express, PostgreSQL, and Prisma ORM.

---

## Tech Stack

- **Frontend:** React 18, Vite, TypeScript, Tailwind CSS v4, Motion for React, Lucide React, React Router, Zustand, TanStack Query, React Hook Form, Zod, Recharts, FullCalendar, dnd-kit, canvas-confetti
- **Backend:** Node.js, Express.js, JWT Authentication, bcryptjs, Multer, Cloudinary (optional), Prisma ORM
- **Database:** PostgreSQL (Neon PostgreSQL or local Docker PostgreSQL)
- **Testing:** Vitest, React Testing Library, Supertest, Playwright

---

## Implementation Checklist

### Completed
- [x] Project initialization in `C:\Users\VICTUS\Desktop\Personal_app` with Git & VS Code configuration
- [x] Design system tokens (Baby Pink `#F8CFE0`, Dark Pink `#D94F89`, Blush `#FFF5F8`, Playfair Display, Inter, Cormorant Garamond Italic)
- [x] Reusable UI component library (Button, Card, Badge, Input/Select/Textarea, Modal, ProgressRing, ProgressBar, EmptyState, ToastContainer, FloatingDecorations)
- [x] Global AppShell: Fixed collapsible 250px Sidebar, Mobile drawer + bottom nav, TopNav with search & profile dropdown, Global Quick-Add floating button & modal
- [x] Landing Page, Login, Registration, Forgot Password, Reset Password
- [x] Responsive Dashboard with live DB metrics, typing greeting, progress ring, hydration tracker, Recharts productivity chart, widget customization
- [x] **Smart Daily Reset & Midnight Rollover (`Asia/Kolkata`)**: Date-specific Today's Tasks, automatic midnight transition without manual reset, daily progress reset while preserving lifetime & weekly analytics
- [x] **Carry Forward & Task History**: Unfinished tasks from prior days surface in Carry Forward with *Move to Today*, *Schedule for Another Date*, and *Keep in Backlog* actions while preserving `createdAt`, `originalScheduledDate`, and `TaskHistory` audit logs
- [x] **Yesterday's Recap & Daily History (`/history`)**: Previous-day summary card + full monthly calendar with color-coded day indicators (Productive, Partial, None) and per-day task/study/workout/habit breakdown
- [x] Full PostgreSQL + Prisma normalized relational schema (`server/prisma/schema.prisma`) & seed script
- [x] Backend Express REST APIs with JWT auth, bcrypt hashing, ownership checks, and anti-duplicate activity rewards
- [x] All 21 modules implemented: Tasks (List/Grid/Kanban/Calendar), Calendar (FullCalendar + drag-drop), Fitness, Study Room (Pomodoro + syllabus), Career (DSA/Apps/Skills/Projects/Interview), Communication, Self-Care, Habits & Virtual Flower Garden, Goals & Milestones, Vision Board, Journal, Finance (+ CSV export), Travel, Entertainment, Wishlist, Rewards, Notifications, Settings & Profile
- [x] Unit & API integration tests (Vitest + Supertest) + Playwright responsive E2E config + Vercel/Render deployment configs

### Pending / Environment Setup Needed by User
- [ ] Connect your PostgreSQL `DATABASE_URL` in `.env` (either Neon PostgreSQL URL or start Docker Desktop and run `docker compose up -d`)
- [ ] Push Prisma schema (`npm run prisma:push`) and optionally seed demo data (`npm run prisma:seed`)
- [ ] Optional: Add Cloudinary keys in `.env` for cloud image hosting (inline dev fallback is active by default)

---

## Running Locally from VS Code Terminal

### 1. Start PostgreSQL
Either paste your **Neon PostgreSQL** connection string into `.env`:
```env
DATABASE_URL="postgresql://USER:PASSWORD@HOST/DB?sslmode=require"
```
Or start local PostgreSQL with Docker Desktop:
```powershell
docker compose up -d
```

### 2. Push Database Schema & Seed Demo Account
```powershell
npm run prisma:push
npm run prisma:seed
```
Demo login created by seed: `aria@myspace.app` / `MySpace2026!`

### 3. Run Frontend & Backend
Run both together:
```powershell
npm run dev
```
Or in two separate VS Code terminals:
- **Backend (`http://localhost:5000`):** `npm run dev:server`
- **Frontend (`http://localhost:5173`):** `npm run dev:client`

### 4. Testing & Typechecking
```powershell
npm run typecheck
npm test
npm run build
```
