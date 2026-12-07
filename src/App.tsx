import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { QueryClientProvider } from '@tanstack/react-query';
import { Toaster } from 'react-hot-toast';
import { queryClient } from '@/lib/query-client';

// Layouts
import AppLayout from '@/components/layout/AppLayout';
import AuthLayout from '@/components/layout/AuthLayout';

// Auth Pages
import LoginPage from '@/pages/LoginPage';
import RegisterPage from '@/pages/RegisterPage';
import ForgotPasswordPage from '@/pages/ForgotPasswordPage';
import OtpPage from '@/pages/OtpPage';
import ResetPasswordPage from '@/pages/ResetPasswordPage';

// App Pages
import DashboardPage from '@/pages/DashboardPage';
import PatientsPage from '@/pages/PatientsPage';
import PatientDetailPage from '@/pages/PatientDetailPage';
import CreatePrescriptionPage from '@/pages/CreatePrescriptionPage';
import PrescriptionDetailPage from '@/pages/PrescriptionDetailPage';
import MedicalTestsPage from '@/pages/MedicalTestsPage';
import MessagingPage from '@/pages/MessagingPage';
import ArticlesPage from '@/pages/ArticlesPage';
import ArticleDetailPage from '@/pages/ArticleDetailPage';
import ArticleEditorPage from '@/pages/ArticleEditorPage';
import ProfilePage from '@/pages/ProfilePage';
import NotificationsPage from '@/pages/NotificationsPage';
import GamificationPage from '@/pages/GamificationPage';
import RewardsPage from '@/pages/RewardsPage';
import RedemptionHistoryPage from '@/pages/RedemptionHistoryPage';
export default function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <BrowserRouter>
        <Routes>
          {/* Auth Routes */}
          <Route element={<AuthLayout />}>
            <Route path="/login" element={<LoginPage />} />
            <Route path="/register" element={<RegisterPage />} />
            <Route path="/forgot-password" element={<ForgotPasswordPage />} />
            <Route path="/otp" element={<OtpPage />} />
            <Route path="/reset-password" element={<ResetPasswordPage />} />
          </Route>

          {/* Protected Routes */}
          <Route element={<AppLayout />}>
            <Route path="/" element={<DashboardPage />} />
            <Route path="/patients" element={<PatientsPage />} />
            <Route path="/patients/:patientId" element={<PatientDetailPage />} />
            <Route path="/prescriptions" element={<Navigate to="/patients" replace />} />
            <Route path="/prescriptions/create" element={<CreatePrescriptionPage />} />
            <Route path="/prescriptions/create/:patientId" element={<CreatePrescriptionPage />} />
            <Route path="/prescriptions/:id/edit" element={<CreatePrescriptionPage />} />
            <Route path="/prescriptions/:id" element={<PrescriptionDetailPage />} />
            <Route path="/tests" element={<MedicalTestsPage />} />
            <Route path="/messaging" element={<MessagingPage />} />
            <Route path="/messaging/:conversationId" element={<MessagingPage />} />
            <Route path="/articles" element={<ArticlesPage />} />
            <Route path="/articles/create" element={<ArticleEditorPage />} />
            <Route path="/articles/:id/edit" element={<ArticleEditorPage />} />
            <Route path="/articles/:id" element={<ArticleDetailPage />} />
            <Route path="/profile" element={<ProfilePage />} />
            <Route path="/notifications" element={<NotificationsPage />} />
            <Route path="/gamification" element={<GamificationPage />} />
            <Route path="/rewards" element={<RewardsPage />} />
            <Route path="/rewards/history" element={<RedemptionHistoryPage />} />
          </Route>

          {/* Fallback */}
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>

      <Toaster
        position="top-center"
        toastOptions={{
          duration: 4000,
          style: {
            background: 'var(--popover)',
            color: 'var(--popover-foreground)',
            border: '1px solid var(--border)',
            borderRadius: '12px',
            padding: '12px 16px',
            fontSize: '14px',
            fontFamily: 'Inter, system-ui, sans-serif',
          },
          success: {
            iconTheme: { primary: '#22C55E', secondary: '#fff' },
          },
          error: {
            iconTheme: { primary: '#EF4444', secondary: '#fff' },
          },
        }}
      />
    </QueryClientProvider>
  );
}


