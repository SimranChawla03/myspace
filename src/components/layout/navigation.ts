import {
  LayoutDashboard,
  CheckSquare,
  CalendarDays,
  Flower2,
  Target,
  Dumbbell,
  BookOpen,
  Briefcase,
  MessageCircleHeart,
  Sparkles,
  Wallet,
  BookHeart,
  Plane,
  Clapperboard,
  ShoppingBag,
  Images,
  Trophy,
  Bell,
  Settings,
  User,
  History,
  type LucideIcon,
} from 'lucide-react';

export interface NavItem {
  label: string;
  path: string;
  icon: LucideIcon;
}

export const mainNavItems: NavItem[] = [
  { label: 'Dashboard', path: '/dashboard', icon: LayoutDashboard },
  { label: 'My Tasks', path: '/tasks', icon: CheckSquare },
  { label: 'Calendar', path: '/calendar', icon: CalendarDays },
  { label: 'Daily History', path: '/history', icon: History },
  { label: 'Habits', path: '/habits', icon: Flower2 },
  { label: 'Goals', path: '/goals', icon: Target },
];

export const lifeNavItems: NavItem[] = [
  { label: 'Fitness', path: '/fitness', icon: Dumbbell },
  { label: 'Study Room', path: '/study', icon: BookOpen },
  { label: 'Career', path: '/career', icon: Briefcase },
  { label: 'Communication', path: '/communication', icon: MessageCircleHeart },
  { label: 'Self-Care', path: '/self-care', icon: Sparkles },
  { label: 'Finance', path: '/finance', icon: Wallet },
  { label: 'Journal', path: '/journal', icon: BookHeart },
  { label: 'Travel', path: '/travel', icon: Plane },
  { label: 'Entertainment', path: '/entertainment', icon: Clapperboard },
  { label: 'Wishlist', path: '/wishlist', icon: ShoppingBag },
  { label: 'Vision Board', path: '/vision-board', icon: Images },
  { label: 'Rewards', path: '/rewards', icon: Trophy },
];

export const bottomNavItems: NavItem[] = [
  { label: 'Notifications', path: '/notifications', icon: Bell },
  { label: 'Settings', path: '/settings', icon: Settings },
  { label: 'Profile', path: '/profile', icon: User },
];

export const allNavItems = [...mainNavItems, ...lifeNavItems, ...bottomNavItems];
