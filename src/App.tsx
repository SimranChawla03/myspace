import { useEffect } from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { AppShell } from '@/components/layout/AppShell';
import { ToastContainer } from '@/components/common/ToastContainer';
import { useUIStore } from '@/store/uiStore';

import { LandingPage } from '@/pages/Landing/LandingPage';
import {
  LoginPage,
  RegisterPage,
  ForgotPasswordPage,
  ResetPasswordPage,
} from '@/pages/Auth/AuthPages';
import { DashboardPage } from '@/pages/Dashboard/DashboardPage';
import { DailyHistoryPage } from '@/pages/History/DailyHistoryPage';
import { TasksPage } from '@/pages/Tasks/TasksPage';
import { CalendarPage } from '@/pages/Calendar/CalendarPage';
import { HabitsPage } from '@/pages/Habits/HabitsPage';
import { GoalsPage } from '@/pages/Goals/GoalsPage';
import { FitnessPage } from '@/pages/Fitness/FitnessPage';
import { StudyPage } from '@/pages/Study/StudyPage';
import { CareerPage } from '@/pages/Career/CareerPage';
import { CommunicationPage } from '@/pages/Communication/CommunicationPage';
import { SelfCarePage } from '@/pages/SelfCare/SelfCarePage';
import { VisionBoardPage } from '@/pages/VisionBoard/VisionBoardPage';
import { JournalPage } from '@/pages/Journal/JournalPage';
import { FinancePage } from '@/pages/Finance/FinancePage';
import { TravelPage } from '@/pages/Travel/TravelPage';
import { EntertainmentPage } from '@/pages/Entertainment/EntertainmentPage';
import { WishlistPage } from '@/pages/Wishlist/WishlistPage';
import { RewardsPage } from '@/pages/Rewards/RewardsPage';
import { NotificationsPage } from '@/pages/Notifications/NotificationsPage';
import { SettingsPage } from '@/pages/Settings/SettingsPage';

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: 1,
      refetchOnWindowFocus: false,
    },
  },
});

export function App() {
  const theme = useUIStore((s) => s.theme);

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
  }, [theme]);

  return (
    <QueryClientProvider client={queryClient}>
      <BrowserRouter>
        <Routes>
          <Route path="/" element={<LandingPage />} />
          <Route path="/login" element={<LoginPage />} />
          <Route path="/register" element={<RegisterPage />} />
          <Route path="/forgot-password" element={<ForgotPasswordPage />} />
          <Route path="/reset-password" element={<ResetPasswordPage />} />

          <Route element={<AppShell />}>
            <Route path="/dashboard" element={<DashboardPage />} />
            <Route path="/history" element={<DailyHistoryPage />} />
            <Route path="/tasks" element={<TasksPage />} />
            <Route path="/calendar" element={<CalendarPage />} />
            <Route path="/habits" element={<HabitsPage />} />
            <Route path="/goals" element={<GoalsPage />} />
            <Route path="/fitness" element={<FitnessPage />} />
            <Route path="/study" element={<StudyPage />} />
            <Route path="/career" element={<CareerPage />} />
            <Route path="/communication" element={<CommunicationPage />} />
            <Route path="/self-care" element={<SelfCarePage />} />
            <Route path="/finance" element={<FinancePage />} />
            <Route path="/journal" element={<JournalPage />} />
            <Route path="/travel" element={<TravelPage />} />
            <Route path="/entertainment" element={<EntertainmentPage />} />
            <Route path="/wishlist" element={<WishlistPage />} />
            <Route path="/vision-board" element={<VisionBoardPage />} />
            <Route path="/rewards" element={<RewardsPage />} />
            <Route path="/notifications" element={<NotificationsPage />} />
            <Route path="/settings" element={<SettingsPage initialTab="appearance" />} />
            <Route path="/profile" element={<SettingsPage initialTab="profile" />} />
          </Route>

          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
      <ToastContainer />
    </QueryClientProvider>
  );
}

export default App;
