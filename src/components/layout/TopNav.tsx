import { useState, useRef, useEffect } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  Bell,
  ChevronDown,
  Menu,
  Plus,
  Search,
  Settings,
  User,
  LogOut,
  Sparkles,
} from 'lucide-react';
import { format } from 'date-fns';
import { useUIStore } from '@/store/uiStore';
import { useAuthStore } from '@/store/authStore';
import { allNavItems } from './navigation';
import { api } from '@/services/api';
import type { NotificationItem } from '@/types';

export function TopNav() {
  const location = useLocation();
  const navigate = useNavigate();
  const { user, logout } = useAuthStore();
  const { setMobileDrawerOpen, searchQuery, setSearchQuery, openQuickAddModal } = useUIStore();
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [searchFocus, setSearchFocus] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  const currentNav = allNavItems.find((n) => location.pathname.startsWith(n.path));
  const pageTitle = currentNav?.label || 'Dashboard';

  const { data: notifData } = useQuery({
    queryKey: ['notifications'],
    queryFn: () => api.get<{ notifications: NotificationItem[] }>('/notifications'),
    staleTime: 30000,
  });

  const unreadCount = (notifData?.notifications || []).filter((n) => !n.isRead).length;

  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  const searchMatches = searchQuery.trim()
    ? allNavItems.filter((item) =>
        item.label.toLowerCase().includes(searchQuery.trim().toLowerCase()),
      )
    : [];

  const initials = (user?.fullName || 'M')
    .split(' ')
    .map((p) => p[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  return (
    <header className="sticky top-0 z-20 flex h-16 items-center justify-between gap-3 border-b border-[#F2D7E2] bg-white/90 px-4 backdrop-blur-md sm:px-6">
      {/* Left: Mobile drawer + Breadcrumb & Page Title */}
      <div className="flex items-center gap-3 min-w-0">
        <button
          onClick={() => setMobileDrawerOpen(true)}
          aria-label="Open navigation menu"
          className="lg:hidden flex h-9 w-9 items-center justify-center rounded-xl border border-[#F2D7E2] bg-[#FFF5F8] text-[#493641] hover:bg-[#FCE4ED]"
        >
          <Menu className="h-5 w-5" />
        </button>

        <div className="min-w-0">
          <div className="hidden sm:flex items-center gap-1.5 text-[11px] text-[#927A87]">
            <span>MySpace ୨୧</span>
            <span>/</span>
            <span className="text-[#D94F89] font-medium">{pageTitle}</span>
          </div>
          <h1 className="font-display text-lg sm:text-xl font-bold text-[#493641] truncate">
            {pageTitle}
          </h1>
        </div>
      </div>

      {/* Center: Global Search */}
      <div className="relative hidden md:block flex-1 max-w-sm">
        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#927A87]" />
        <input
          type="search"
          value={searchQuery}
          onFocus={() => setSearchFocus(true)}
          onBlur={() => setTimeout(() => setSearchFocus(false), 180)}
          onChange={(e) => setSearchQuery(e.target.value)}
          placeholder="Search pages, tasks, habits, goals..."
          className="h-9 w-full rounded-xl border border-[#F2D7E2] bg-[#FFF5F8] pl-9 pr-3 text-sm text-[#493641] placeholder:text-[#927A87] focus:border-[#D94F89] focus:bg-white focus:outline-none"
        />
        {searchFocus && searchMatches.length > 0 && (
          <div className="absolute left-0 right-0 top-11 rounded-2xl border border-[#F2D7E2] bg-white p-2 shadow-xl z-50">
            <p className="px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wider text-[#927A87]">
              Jump to module
            </p>
            {searchMatches.slice(0, 5).map((item) => {
              const Icon = item.icon;
              return (
                <button
                  key={item.path}
                  onMouseDown={() => {
                    navigate(item.path);
                    setSearchQuery('');
                  }}
                  className="flex w-full items-center gap-2.5 rounded-xl px-2.5 py-2 text-sm text-[#493641] hover:bg-[#FCE4ED] hover:text-[#D94F89]"
                >
                  <Icon className="h-4 w-4" />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Right: Current Date, Quick Add, Notifications, Profile Dropdown */}
      <div className="flex items-center gap-2 sm:gap-3">
        <span className="hidden xl:inline-flex items-center gap-1.5 rounded-xl border border-[#F2D7E2] bg-[#FFF5F8] px-3 py-1.5 text-xs font-medium text-[#493641]">
          <Sparkles className="h-3.5 w-3.5 text-[#D94F89]" />
          {format(new Date(), 'EEE, MMM d')}
        </span>

        <button
          onClick={() => openQuickAddModal('task')}
          className="hidden sm:inline-flex items-center gap-1.5 rounded-xl bg-[#D94F89] px-3 py-1.5 text-xs font-medium text-white shadow-sm hover:bg-[#c53e77] cursor-pointer"
        >
          <Plus className="h-3.5 w-3.5" />
          <span>Quick Add</span>
        </button>

        <Link
          to="/notifications"
          aria-label="Notifications"
          className="relative flex h-9 w-9 items-center justify-center rounded-xl border border-[#F2D7E2] bg-[#FFF5F8] text-[#493641] transition-colors hover:bg-[#FCE4ED] hover:text-[#D94F89]"
        >
          <Bell className="h-4 w-4" />
          {unreadCount > 0 && (
            <span className="absolute -right-1 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-[#D94F89] px-1 text-[10px] font-bold text-white">
              {unreadCount > 9 ? '9+' : unreadCount}
            </span>
          )}
        </Link>

        {/* Profile Dropdown */}
        <div className="relative" ref={dropdownRef}>
          <button
            onClick={() => setDropdownOpen((o) => !o)}
            className="flex items-center gap-2 rounded-xl border border-[#F2D7E2] bg-white p-1 pr-2 transition-colors hover:bg-[#FFF5F8] cursor-pointer"
          >
            {user?.profile?.avatarUrl ? (
              <img
                src={user.profile.avatarUrl}
                alt={user.fullName}
                className="h-7 w-7 rounded-lg object-cover"
              />
            ) : (
              <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#FCE4ED] text-xs font-bold text-[#D94F89]">
                {initials}
              </div>
            )}
            <span className="hidden sm:block text-xs font-medium text-[#493641] max-w-[100px] truncate">
              {user?.profile?.displayName || user?.fullName?.split(' ')[0] || 'MySpace'}
            </span>
            <ChevronDown className="h-3.5 w-3.5 text-[#927A87]" />
          </button>

          {dropdownOpen && (
            <div className="absolute right-0 top-12 w-52 rounded-2xl border border-[#F2D7E2] bg-white p-2 shadow-xl z-50">
              <div className="border-b border-[#F2D7E2] px-3 py-2 mb-1">
                <p className="text-xs font-semibold text-[#493641] truncate">{user?.fullName}</p>
                <p className="text-[11px] text-[#927A87] truncate">{user?.email}</p>
              </div>
              <Link
                to="/profile"
                onClick={() => setDropdownOpen(false)}
                className="flex items-center gap-2 rounded-xl px-3 py-2 text-xs font-medium text-[#493641] hover:bg-[#FCE4ED] hover:text-[#D94F89]"
              >
                <User className="h-3.5 w-3.5" />
                My Profile
              </Link>
              <Link
                to="/settings"
                onClick={() => setDropdownOpen(false)}
                className="flex items-center gap-2 rounded-xl px-3 py-2 text-xs font-medium text-[#493641] hover:bg-[#FCE4ED] hover:text-[#D94F89]"
              >
                <Settings className="h-3.5 w-3.5" />
                Settings
              </Link>
              <button
                onClick={() => {
                  setDropdownOpen(false);
                  logout();
                  navigate('/login');
                }}
                className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-xs font-medium text-rose-600 hover:bg-rose-50 cursor-pointer"
              >
                <LogOut className="h-3.5 w-3.5" />
                Logout
              </button>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
