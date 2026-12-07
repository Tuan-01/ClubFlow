import { BrowserRouter, Route, Routes } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import { ProtectedRoute } from './components/ProtectedRoute';
import { LoginPage } from './pages/LoginPage';
import { NotFoundPage } from './pages/NotFoundPage';
import { ExecutiveCampaignPage } from './pages/ExecutiveCampaignPage';
import { ExecutiveInterviewSetupPage } from './pages/ExecutiveInterviewSetupPage';
import { ExecutiveApplicationsPage } from './pages/ExecutiveApplicationsPage';
import { PublicCampaignPage } from './pages/PublicCampaignPage';
import { ApplyPage } from './pages/ApplyPage';
import {
  ApplicantApplicationsPage,
  ApplicantApplicationDetailPage,
} from './pages/ApplicantApplicationsPage';
import { ExecutiveSchedulingPage } from './pages/ExecutiveSchedulingPage';
import { InterviewerInterviewsPage } from './pages/InterviewerInterviewsPage';
import { ExecutiveResultsPage } from './pages/ExecutiveResultsPage';

export function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/" element={<PublicCampaignPage />} />
          <Route path="/login" element={<LoginPage />} />

          <Route
            path="/apply"
            element={
              <ProtectedRoute allowedRoles={['applicant']}>
                <ApplyPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/applications"
            element={
              <ProtectedRoute allowedRoles={['applicant']}>
                <ApplicantApplicationsPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/applications/:id"
            element={
              <ProtectedRoute allowedRoles={['applicant']}>
                <ApplicantApplicationDetailPage />
              </ProtectedRoute>
            }
          />

          <Route
            path="/interviewer/interviews"
            element={
              <ProtectedRoute allowedRoles={['interviewer']}>
                <InterviewerInterviewsPage />
              </ProtectedRoute>
            }
          />

          <Route
            path="/executive/campaign"
            element={
              <ProtectedRoute allowedRoles={['executive']}>
                <ExecutiveCampaignPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/executive/interview-setup"
            element={
              <ProtectedRoute allowedRoles={['executive']}>
                <ExecutiveInterviewSetupPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/executive/applications"
            element={
              <ProtectedRoute allowedRoles={['executive']}>
                <ExecutiveApplicationsPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/executive/scheduling"
            element={
              <ProtectedRoute allowedRoles={['executive']}>
                <ExecutiveSchedulingPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/executive/results"
            element={
              <ProtectedRoute allowedRoles={['executive']}>
                <ExecutiveResultsPage />
              </ProtectedRoute>
            }
          />

          <Route path="*" element={<NotFoundPage />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}

export default App;
