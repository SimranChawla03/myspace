import { NavLink, useNavigate } from 'react-router-dom';
import { ChevronLeft, ChevronRight, LogOut, X } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { cn } from '@/utils/cn';
import { useUIStore } from '@/store/uiStore';
import { useAuthStore } from '@/store/authStore';
import { mainNavItems, lifeNavItems, bottomNavItems, type NavItem } from './navigation';

function SidebarLink({
  item,
  collapsed,
  onClick,
}: {
  item: NavItem;
  collapsed: boolean;
  onClick?: () => void;
}) {
  const Icon = item.icon;
  return (
    <NavLink
      to={item.path}
      onClick={onClick}
      title={collapsed ? item.label : undefined}
      className={({ isActive }) =>
        cn(
          'group relative flex items-center gap-3 rounded-xl px-3 py-2 text-sm font-medium transition-all duration-150',
          isActive
            ? 'bg-[#D94F89] text-white shadow-[0_4px_14px_-2px_rgba(217,79,137,0.38)]'
            : 'text-[#493641] hover:bg-[#FCE4ED] hover:text-[#D94F89]',
          collapsed && 'justify-center px-2',
        )
      }
    >
      <Icon className="h-[18px] w-[18px] shrink-0" />
      {!collapsed && <span className="truncate">{item.label}</span>}
      {collapsed && (
        <span className="pointer-events-none absolute left-full ml-3 hidden whitespace-nowrap rounded-lg bg-[#493641] px-2.5 py-1 text-xs text-white shadow-md group-hover:block z-50">
          {item.label}
        </span>
      )}
    </NavLink>
  );
}

function SidebarContent({
  collapsed,
  onToggleCollapse,
  onCloseMobile,
}: {
  collapsed: boolean;
  onToggleCollapse?: () => void;
  onCloseMobile?: () => void;
}) {
  const logout = useAuthStore((s) => s.logout);
  const navigate = useNavigate();

  const handleLogout = () => {
    logout();
    onCloseMobile?.();
    navigate('/login');
  };

  return (
    <div className="flex h-full flex-col bg-white border-r border-[#F2D7E2]">
      {/* Logo Header */}
      <div
        className={cn(
          'flex h-16 items-center border-b border-[#F2D7E2] px-4',
          collapsed ? 'justify-center' : 'justify-between',
        )}
      >
        <NavLink
          to="/dashboard"
          onClick={onCloseMobile}
          className="flex items-center gap-2 overflow-hidden"
        >
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#FCE4ED] text-[#D94F89] font-display font-bold text-base border border-[#F2D7E2]">
            ୨୧
          </span>
          {!collapsed && (
            <div className="leading-tight">
              <span className="font-display text-lg font-bold text-[#493641]">MySpace</span>
              <span className="ml-1 text-xs text-[#D94F89]">୨୧</span>
            </div>
          )}
        </NavLink>

        {onToggleCollapse && !collapsed && (
          <button
            onClick={onToggleCollapse}
            aria-label="Collapse sidebar"
            className="hidden lg:flex h-7 w-7 items-center justify-center rounded-lg text-[#927A87] hover:bg-[#FCE4ED] hover:text-[#D94F89]"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
        )}
        {onCloseMobile && (
          <button
            onClick={onCloseMobile}
            aria-label="Close navigation menu"
            className="lg:hidden rounded-lg p-1.5 text-[#927A87] hover:bg-[#FCE4ED]"
          >
            <X className="h-5 w-5" />
          </button>
        )}
      </div>

      {collapsed && onToggleCollapse && (
        <div className="hidden lg:flex justify-center pt-2">
          <button
            onClick={onToggleCollapse}
            aria-label="Expand sidebar"
            className="flex h-7 w-7 items-center justify-center rounded-lg text-[#927A87] hover:bg-[#FCE4ED] hover:text-[#D94F89]"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* Scrollable Navigation */}
      <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-5">
        <div>
          {!collapsed && (
            <p className="px-3 mb-1.5 text-[10px] font-semibold uppercase tracking-widest text-[#927A87]">
              Main
            </p>
          )}
          <div className="space-y-1">
            {mainNavItems.map((item) => (
              <SidebarLink
                key={item.path}
                item={item}
                collapsed={collapsed}
                onClick={onCloseMobile}
              />
            ))}
          </div>
        </div>

        <div>
          {!collapsed && (
            <p className="px-3 mb-1.5 text-[10px] font-semibold uppercase tracking-widest text-[#927A87]">
              My Life
            </p>
          )}
          <div className="space-y-1">
            {lifeNavItems.map((item) => (
              <SidebarLink
                key={item.path}
                item={item}
                collapsed={collapsed}
                onClick={onCloseMobile}
              />
            ))}
          </div>
        </div>
      </nav>

      {/* Bottom section */}
      <div className="border-t border-[#F2D7E2] p-3 space-y-1">
        {bottomNavItems.map((item) => (
          <SidebarLink
            key={item.path}
            item={item}
            collapsed={collapsed}
            onClick={onCloseMobile}
          />
        ))}
        <button
          onClick={handleLogout}
          title={collapsed ? 'Logout' : undefined}
          className={cn(
            'flex w-full items-center gap-3 rounded-xl px-3 py-2 text-sm font-medium text-[#927A87] transition-colors hover:bg-rose-50 hover:text-rose-600 cursor-pointer',
            collapsed && 'justify-center px-2',
          )}
        >
          <LogOut className="h-[18px] w-[18px] shrink-0" />
          {!collapsed && <span>Logout</span>}
        </button>
      </div>
    </div>
  );
}

export function Sidebar() {
  const { sidebarCollapsed, toggleSidebar, mobileDrawerOpen, setMobileDrawerOpen } = useUIStore();

  return (
    <>
      {/* Desktop Fixed Sidebar (~250px or 76px collapsed) */}
      <aside
        className={cn(
          'hidden lg:block shrink-0 transition-all duration-200 sticky top-0 h-screen z-30',
          sidebarCollapsed ? 'w-[76px]' : 'w-[250px]',
        )}
      >
        <SidebarContent collapsed={sidebarCollapsed} onToggleCollapse={toggleSidebar} />
      </aside>

      {/* Mobile Navigation Drawer */}
      <AnimatePresence>
        {mobileDrawerOpen && (
          <div className="fixed inset-0 z-50 lg:hidden flex">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setMobileDrawerOpen(false)}
              className="fixed inset-0 bg-[#493641]/30 backdrop-blur-xs"
            />
            <motion.aside
              initial={{ x: -260 }}
              animate={{ x: 0 }}
              exit={{ x: -260 }}
              transition={{ type: 'spring', stiffness: 320, damping: 32 }}
              className="relative z-10 w-[260px] max-w-[82vw] h-full shadow-2xl"
            >
              <SidebarContent
                collapsed={false}
                onCloseMobile={() => setMobileDrawerOpen(false)}
              />
            </motion.aside>
          </div>
        )}
      </AnimatePresence>
    </>
  );
}
