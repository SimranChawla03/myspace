import { Link } from 'react-router-dom';
import { motion } from 'motion/react';
import {
  Sparkles,
  CheckCircle2,
  Flower2,
  Dumbbell,
  BookOpen,
  Briefcase,
  Heart,
  Target,
  ArrowRight,
  Star,
} from 'lucide-react';
import { Button } from '@/components/common/Button';
import { Card } from '@/components/common/Card';
import { FloatingDecorations } from '@/components/common/FloatingDecorations';
import { useAuthStore } from '@/store/authStore';

const features = [
  {
    icon: CheckCircle2,
    title: 'Productivity & Tasks',
    description:
      'List, Grid, Kanban, and Calendar views with subtasks, priorities, and confetti celebrations.',
  },
  {
    icon: Dumbbell,
    title: 'Fitness & Wellness',
    description:
      'Workout splits, rest timers, personal records, water intake, sleep, and gentle nutrition logs.',
  },
  {
    icon: BookOpen,
    title: 'Cozy Study Room',
    description:
      'Subject syllabi, topic mastery, exam countdowns, and a dreamy Pomodoro focus timer.',
  },
  {
    icon: Briefcase,
    title: 'Career & Placement',
    description:
      'Track DSA problems, coding streaks, project links, skills, and job applications in one place.',
  },
  {
    icon: Heart,
    title: 'Self-Care & Journal',
    description:
      'AM/PM skincare routines, mood reflections, gratitude logs, and private diary entries.',
  },
  {
    icon: Target,
    title: 'Goals & Virtual Garden',
    description:
      'Milestones, Pinterest-style vision boards, and a blooming flower garden powered by your habits.',
  },
];

export function LandingPage() {
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);

  return (
    <div className="min-h-screen bg-[#FFF5F8] text-[#493641] relative overflow-hidden">
      <FloatingDecorations />

      {/* Navbar */}
      <header className="sticky top-0 z-30 border-b border-[#F2D7E2] bg-white/85 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
          <Link to="/" className="flex items-center gap-2">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#FCE4ED] text-[#D94F89] font-display font-bold border border-[#F2D7E2]">
              ୨୧
            </span>
            <span className="font-display text-xl font-bold text-[#493641]">
              MySpace <span className="text-[#D94F89] text-sm">୨୧</span>
            </span>
          </Link>

          <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-[#927A87]">
            <a href="#home" className="hover:text-[#D94F89] transition-colors">
              Home
            </a>
            <a href="#features" className="hover:text-[#D94F89] transition-colors">
              Features
            </a>
            <a href="#about" className="hover:text-[#D94F89] transition-colors">
              About
            </a>
          </nav>

          <div className="flex items-center gap-2.5">
            {isAuthenticated ? (
              <Link to="/dashboard">
                <Button size="sm">Open Dashboard ୨୧</Button>
              </Link>
            ) : (
              <>
                <Link to="/login">
                  <Button variant="ghost" size="sm">
                    Login
                  </Button>
                </Link>
                <Link to="/register">
                  <Button size="sm">Get Started</Button>
                </Link>
              </>
            )}
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <section id="home" className="relative mx-auto max-w-6xl px-4 pt-14 pb-20 sm:px-6 lg:pt-20">
        <div className="grid items-center gap-12 lg:grid-cols-2">
          <motion.div
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5 }}
            className="space-y-6"
          >
            <div className="inline-flex items-center gap-2 rounded-full border border-[#F2D7E2] bg-white px-4 py-1.5 text-xs font-medium text-[#D94F89] shadow-xs">
              <Sparkles className="h-3.5 w-3.5" />
              <span>MySpace ୨୧ — A little space for your big dreams</span>
            </div>

            <h1 className="font-display text-4xl font-bold leading-tight text-[#493641] sm:text-5xl lg:text-6xl">
              Your life, your goals,{' '}
              <span className="text-[#D94F89] italic font-normal">your little world.</span>
            </h1>

            <p className="max-w-xl text-base leading-relaxed text-[#927A87] sm:text-lg">
              Where Pinterest inspiration meets Notion clarity, a cozy digital planner, a mindful
              fitness &amp; study companion, and a heartfelt personal journal — crafted in soft
              pastel pink.
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-2">
              <Link to={isAuthenticated ? '/dashboard' : '/register'}>
                <Button size="lg" className="gap-2">
                  Get Started Free
                  <ArrowRight className="h-4 w-4" />
                </Button>
              </Link>
              <a href="#features">
                <Button variant="secondary" size="lg">
                  Explore Features
                </Button>
              </a>
            </div>

            <div className="flex items-center gap-6 pt-3 text-xs text-[#927A87]">
              <span className="flex items-center gap-1.5">
                <Flower2 className="h-4 w-4 text-[#D94F89]" /> Virtual Habit Garden
              </span>
              <span className="flex items-center gap-1.5">
                <Star className="h-4 w-4 text-[#D94F89]" /> 20+ Integrated Life Modules
              </span>
            </div>
          </motion.div>

          {/* Interactive Dashboard Preview Card */}
          <motion.div
            initial={{ opacity: 0, scale: 0.96 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.55, delay: 0.1 }}
          >
            <Card className="p-5 sm:p-6 bg-white/95 border-[#F2D7E2] shadow-[0_20px_50px_-12px_rgba(217,79,137,0.22)]">
              <div className="flex items-center justify-between border-b border-[#F2D7E2] pb-4 mb-4">
                <div>
                  <p className="font-quote text-lg text-[#D94F89]">
                    “Bloom softly at your own pace.”
                  </p>
                  <h3 className="font-display text-xl font-bold text-[#493641]">
                    Today in MySpace ୨୧
                  </h3>
                </div>
                <span className="rounded-full bg-[#FCE4ED] px-3 py-1 text-xs font-semibold text-[#D94F89]">
                  Level 4 ✿
                </span>
              </div>

              <div className="grid grid-cols-2 gap-3 mb-4">
                <div className="rounded-2xl bg-[#FFF5F8] border border-[#F2D7E2] p-3.5">
                  <p className="text-xs text-[#927A87]">Daily Progress</p>
                  <p className="font-display text-2xl font-bold text-[#D94F89] mt-1">86%</p>
                  <div className="mt-2 h-1.5 rounded-full bg-[#FCE4ED]">
                    <div className="h-full w-[86%] rounded-full bg-[#D94F89]" />
                  </div>
                </div>
                <div className="rounded-2xl bg-[#FFF5F8] border border-[#F2D7E2] p-3.5">
                  <p className="text-xs text-[#927A87]">Habit Streak</p>
                  <p className="font-display text-2xl font-bold text-[#493641] mt-1">12 Days ✿</p>
                  <p className="text-[11px] text-[#D94F89] mt-1">4 flowers blooming</p>
                </div>
              </div>

              <div className="space-y-2">
                {[
                  { text: 'Morning Matcha & 25m Pomodoro Focus', done: true },
                  { text: 'Pilates Sculpt + 2.5L Hydration Goal', done: true },
                  { text: 'Evening Skincare & Gratitude Reflection', done: false },
                ].map((item, i) => (
                  <div
                    key={i}
                    className="flex items-center gap-3 rounded-xl border border-[#F2D7E2] bg-white px-3.5 py-2.5 text-sm"
                  >
                    <span
                      className={`h-4 w-4 rounded-md border flex items-center justify-center text-[10px] ${
                        item.done
                          ? 'bg-[#D94F89] border-[#D94F89] text-white'
                          : 'border-[#E98BB1]'
                      }`}
                    >
                      {item.done ? '✓' : ''}
                    </span>
                    <span className={item.done ? 'line-through text-[#927A87]' : 'text-[#493641]'}>
                      {item.text}
                    </span>
                  </div>
                ))}
              </div>
            </Card>
          </motion.div>
        </div>
      </section>

      {/* Feature Showcase */}
      <section id="features" className="mx-auto max-w-6xl px-4 py-16 sm:px-6">
        <div className="text-center max-w-2xl mx-auto mb-12">
          <span className="inline-block rounded-full bg-[#FCE4ED] px-3.5 py-1 text-xs font-semibold text-[#D94F89] mb-3">
            Everything in One Soft Space
          </span>
          <h2 className="font-display text-3xl sm:text-4xl font-bold text-[#493641]">
            Designed for every chapter of your day
          </h2>
          <p className="mt-3 text-sm sm:text-base text-[#927A87]">
            Replace scattered spreadsheets, sticky notes, and five different apps with one cohesive
            sanctuary.
          </p>
        </div>

        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {features.map(({ icon: Icon, title, description }) => (
            <Card key={title} hoverable className="p-6">
              <div className="mb-4 flex h-11 w-11 items-center justify-center rounded-2xl bg-[#FCE4ED] text-[#D94F89]">
                <Icon className="h-5 w-5" />
              </div>
              <h3 className="font-display text-xl font-semibold text-[#493641]">{title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-[#927A87]">{description}</p>
            </Card>
          ))}
        </div>
      </section>

      {/* Why MySpace Section */}
      <section id="about" className="mx-auto max-w-6xl px-4 py-16 sm:px-6">
        <Card className="bg-white p-8 sm:p-12 border-[#F2D7E2]">
          <div className="grid gap-8 lg:grid-cols-2 items-center">
            <div>
              <span className="font-quote text-2xl text-[#D94F89]">Why MySpace ୨୧?</span>
              <h2 className="font-display text-3xl font-bold text-[#493641] mt-2">
                Gentle discipline beats burnout every single time.
              </h2>
              <p className="mt-4 text-sm sm:text-base leading-relaxed text-[#927A87]">
                Most productivity tools feel cold, clinical, and punishing when you miss a day.
                MySpace celebrates your consistency with a blooming flower garden, meaningful
                milestones, and a calm aesthetic you genuinely look forward to opening every
                morning.
              </p>
            </div>
            <div className="grid grid-cols-2 gap-4">
              {[
                { label: 'Real Persistence', desc: 'PostgreSQL + Prisma backed' },
                { label: 'No Punishing Streaks', desc: 'Garden grows at your pace' },
                { label: 'Vision & Dreams', desc: 'Pinterest-style mood boards' },
                { label: 'All-in-One Shell', desc: 'Finance, Travel, Study & More' },
              ].map((stat) => (
                <div
                  key={stat.label}
                  className="rounded-2xl border border-[#F2D7E2] bg-[#FFF5F8] p-4"
                >
                  <p className="font-display font-semibold text-[#493641]">{stat.label}</p>
                  <p className="text-xs text-[#927A87] mt-1">{stat.desc}</p>
                </div>
              ))}
            </div>
          </div>
        </Card>
      </section>

      {/* Footer */}
      <footer className="border-t border-[#F2D7E2] bg-white py-8">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-4 px-4 sm:flex-row sm:px-6">
          <div className="flex items-center gap-2">
            <span className="font-display font-bold text-[#493641]">MySpace ୨୧</span>
            <span className="text-xs text-[#927A87]">— A little space for your big dreams.</span>
          </div>
          <div className="flex gap-5 text-xs text-[#927A87]">
            <Link to="/login" className="hover:text-[#D94F89]">
              Login
            </Link>
            <Link to="/register" className="hover:text-[#D94F89]">
              Create Account
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
