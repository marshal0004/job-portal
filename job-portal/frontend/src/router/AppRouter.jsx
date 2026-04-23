import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { Toaster } from 'sonner';
import Navbar from '../components/layout/Navbar';
import Footer from '../components/layout/Footer';
import ProtectedRoute from '../components/auth/ProtectedRoute';

// Auth
import LoginPage from '../pages/auth/LoginPage';
import RegisterPage from '../pages/auth/RegisterPage';
import ForgotPasswordPage from '../pages/auth/ForgotPasswordPage';
import ResetPasswordPage from '../pages/auth/ResetPasswordPage';
import VerifyEmailPage from '../pages/auth/VerifyEmailPage';

// Public
import HomePage from '../pages/public/HomePage';
import JobSearchPage from '../pages/public/JobSearchPage';
import JobDetailPage from '../pages/public/JobDetailPage';
import CompaniesPage from '../pages/public/CompaniesPage';
import CompanyPage from '../pages/public/CompanyPage';
import SalaryInsightsPage from '../pages/public/SalaryInsightsPage';
import CompanyReviewsPage from '../pages/public/CompanyReviewsPage';

// Seeker
import SeekerDashboard from '../pages/seeker/DashboardPage';
import ProfilePage from '../pages/seeker/ProfilePage';
import ApplicationsPage from '../pages/seeker/ApplicationsPage';
import SavedJobsPage from '../pages/seeker/SavedJobsPage';
import AlertsPage from '../pages/seeker/AlertsPage';
import NotificationsPage from '../pages/seeker/NotificationsPage';

// Employer
import EmployerDashboard from '../pages/employer/DashboardPage';
import CreateJobPage from '../pages/employer/CreateJobPage';
import EditJobPage from '../pages/employer/EditJobPage';
import JobsListPage from '../pages/employer/JobsListPage';
import ApplicantsPage from '../pages/employer/ApplicantsPage';
import CompanyProfilePage from '../pages/employer/CompanyProfilePage';

// Admin
import AdminDashboard from '../pages/admin/DashboardPage';
import UsersPage from '../pages/admin/UsersPage';
import AdminJobsPage from '../pages/admin/JobsPage';

export default function AppRouter() {
  return (
    <BrowserRouter basename="/portal">
      <div className="min-h-screen flex flex-col bg-gray-50">
        <Navbar />
        <main className="flex-1">
          <Routes>
            {/* Public */}
            <Route path="/" element={<HomePage />} />
            <Route path="/jobs" element={<JobSearchPage />} />
            <Route path="/jobs/:id" element={<JobDetailPage />} />
            <Route path="/companies" element={<CompaniesPage />} />
            <Route path="/companies/:id" element={<CompanyPage />} />
            <Route path="/salary-insights" element={<SalaryInsightsPage />} />
            <Route path="/reviews" element={<CompanyReviewsPage />} />

            {/* Auth */}
            <Route path="/login" element={<LoginPage />} />
            <Route path="/register" element={<RegisterPage />} />
            <Route path="/forgot-password" element={<ForgotPasswordPage />} />
            <Route path="/reset-password" element={<ResetPasswordPage />} />
            <Route path="/verify-email" element={<VerifyEmailPage />} />

            {/* Seeker */}
            <Route path="/dashboard" element={<ProtectedRoute role="JOB_SEEKER"><SeekerDashboard /></ProtectedRoute>} />
            <Route path="/seeker/profile" element={<ProtectedRoute role="JOB_SEEKER"><ProfilePage /></ProtectedRoute>} />
            <Route path="/seeker/applications" element={<ProtectedRoute role="JOB_SEEKER"><ApplicationsPage /></ProtectedRoute>} />
            <Route path="/seeker/saved" element={<ProtectedRoute role="JOB_SEEKER"><SavedJobsPage /></ProtectedRoute>} />
            <Route path="/seeker/alerts" element={<ProtectedRoute role="JOB_SEEKER"><AlertsPage /></ProtectedRoute>} />
            <Route path="/seeker/notifications" element={<ProtectedRoute role="JOB_SEEKER"><NotificationsPage /></ProtectedRoute>} />

            {/* Employer */}
            <Route path="/employer/dashboard" element={<ProtectedRoute role="EMPLOYER"><EmployerDashboard /></ProtectedRoute>} />
            <Route path="/employer/jobs" element={<ProtectedRoute role="EMPLOYER"><JobsListPage /></ProtectedRoute>} />
            <Route path="/employer/jobs/new" element={<ProtectedRoute role="EMPLOYER"><CreateJobPage /></ProtectedRoute>} />
            <Route path="/employer/jobs/:jobId/edit" element={<ProtectedRoute role="EMPLOYER"><EditJobPage /></ProtectedRoute>} />
            <Route path="/employer/jobs/:jobId/applicants" element={<ProtectedRoute role="EMPLOYER"><ApplicantsPage /></ProtectedRoute>} />
            <Route path="/employer/company" element={<ProtectedRoute role="EMPLOYER"><CompanyProfilePage /></ProtectedRoute>} />

            {/* Admin */}
            <Route path="/admin/dashboard" element={<ProtectedRoute role="ADMIN"><AdminDashboard /></ProtectedRoute>} />
            <Route path="/admin/users" element={<ProtectedRoute role="ADMIN"><UsersPage /></ProtectedRoute>} />
            <Route path="/admin/jobs" element={<ProtectedRoute role="ADMIN"><AdminJobsPage /></ProtectedRoute>} />

            {/* Catch-all */}
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </main>
        <Footer />
        <Toaster position="top-right" richColors closeButton />
      </div>
    </BrowserRouter>
  );
}
