import { BrowserRouter, Routes, Route } from 'react-router-dom';
import Navbar from '../components/layout/Navbar';
import Footer from '../components/layout/Footer';
import ProtectedRoute from '../components/auth/ProtectedRoute';

// Public pages
import HomePage from '../pages/public/HomePage';
import { JobSearchPage, JobDetailPage } from '../pages/public/JobPages';
import LoginPage from '../pages/auth/LoginPage';
import RegisterPage from '../pages/auth/RegisterPage';
import ForgotPasswordPage from '../pages/auth/ForgotPasswordPage';

// Seeker pages
import SeekerDashboard from '../pages/seeker/DashboardPage';
import ProfilePage from '../pages/seeker/ProfilePage';
import ApplicationsPage from '../pages/seeker/ApplicationsPage';
import SavedJobsPage from '../pages/seeker/SavedJobsPage';

// Employer pages
import EmployerDashboard from '../pages/employer/DashboardPage';
import CreateJobPage from '../pages/employer/CreateJobPage';
import ApplicantsPage from '../pages/employer/ApplicantsPage';
import CompanyProfilePage from '../pages/employer/CompanyProfilePage';

// Admin pages
import AdminDashboard from '../pages/admin/DashboardPage';

export default function AppRouter() {
  return (
    <BrowserRouter>
      <div className="min-h-screen flex flex-col bg-gray-50">
        <Navbar />
        <main className="flex-1">
          <Routes>
            {/* Public */}
            <Route path="/" element={<HomePage />} />
            <Route path="/jobs" element={<JobSearchPage />} />
            <Route path="/jobs/:id" element={<JobDetailPage />} />
            <Route path="/login" element={<LoginPage />} />
            <Route path="/register" element={<RegisterPage />} />
            <Route path="/forgot-password" element={<ForgotPasswordPage />} />

            {/* Seeker */}
            <Route path="/seeker/dashboard" element={<ProtectedRoute role="JOB_SEEKER"><SeekerDashboard /></ProtectedRoute>} />
            <Route path="/seeker/profile" element={<ProtectedRoute role="JOB_SEEKER"><ProfilePage /></ProtectedRoute>} />
            <Route path="/seeker/applications" element={<ProtectedRoute role="JOB_SEEKER"><ApplicationsPage /></ProtectedRoute>} />
            <Route path="/seeker/saved" element={<ProtectedRoute role="JOB_SEEKER"><SavedJobsPage /></ProtectedRoute>} />

            {/* Employer */}
            <Route path="/employer/dashboard" element={<ProtectedRoute role="EMPLOYER"><EmployerDashboard /></ProtectedRoute>} />
            <Route path="/employer/company" element={<ProtectedRoute role="EMPLOYER"><CompanyProfilePage /></ProtectedRoute>} />
            <Route path="/employer/jobs/new" element={<ProtectedRoute role="EMPLOYER"><CreateJobPage /></ProtectedRoute>} />
            <Route path="/employer/jobs/:jobId/applicants" element={<ProtectedRoute role="EMPLOYER"><ApplicantsPage /></ProtectedRoute>} />

            {/* Admin */}
            <Route path="/admin/dashboard" element={<ProtectedRoute role="ADMIN"><AdminDashboard /></ProtectedRoute>} />
          </Routes>
        </main>
        <Footer />
      </div>
    </BrowserRouter>
  );
}
