import { Navigate, Outlet, NavLink } from 'react-router-dom';
import { LayoutDashboard, CheckSquare, CalendarDays, Flower2, BookHeart } from 'lucide-react';
import { useAuthStore } from '@/store/authStore';
import { Sidebar } from './Sidebar';
import { TopNav } from './TopNav';
import { QuickAddMenu } from './QuickAddMenu';
import { cn } from '@/utils/cn';

const mobileBottomTabs = [
  { label: 'Home', path: '/dashboard', icon: LayoutDashboard },
  { label: 'Tasks', path: '/tasks', icon: CheckSquare },
  { label: 'Calendar', path: '/calendar', icon: CalendarDays },
  { label: 'Habits', path: '/habits', icon: Flower2 },
  { label: 'Journal', path: '/journal', icon: BookHeart },
];

export function AppShell() {
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);

  if (!isAuthenticated) {
    return <Navigate to="/login" replace />;
  }

  return (
    <div className="flex min-h-screen bg-[#FFF5F8] text-[#493641]">
      <Sidebar />

      <div className="flex flex-1 flex-col min-w-0">
        <TopNav />

        <main className="flex-1 px-4 py-5 pb-24 sm:px-6 lg:px-8 lg:pb-10 max-w-[1440px] w-full mx-auto">
          <Outlet />
        </main>
      </div>

      <QuickAddMenu />

      {/* Mobile Bottom Navigation */}
      <nav
        aria-label="Mobile quick navigation"
        className="fixed bottom-0 left-0 right-0 z-30 flex items-center justify-around border-t border-[#F2D7E2] bg-white/95 px-2 py-1.5 backdrop-blur-md lg:hidden"
      >
        {mobileBottomTabs.map(({ label, path, icon: Icon }) => (
          <NavLink
            key={path}
            to={path}
            className={({ isActive }) =>
              cn(
                'flex flex-col items-center gap-0.5 rounded-xl px-3 py-1 text-[10px] font-medium transition-colors',
                isActive ? 'text-[#D94F89] bg-[#FCE4ED]/60' : 'text-[#927A87]',
              )
            }
          >
            <Icon className="h-4 w-4" />
            <span>{label}</span>
          </NavLink>
        ))}
      </nav>
    </div>
  );
}
