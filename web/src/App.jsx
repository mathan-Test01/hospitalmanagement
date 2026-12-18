import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import { ThemeProvider } from './context/ThemeContext';
import Layout from './components/Layout';
import LoginPage from './pages/LoginPage';
import DashboardPage from './pages/DashboardPage';
import OPPage from './pages/OPPage';
import IPPage from './pages/IPPage';
import PharmacyHubPage from './pages/PharmacyHubPage';
import CashCounterPage from './pages/CashCounterPage';
import RosterPage from './pages/RosterPage';
import FinanceHubPage from './pages/FinanceHubPage';

function getLandingRoute(role) {
  if (role === 'Pharmacy' || role === 'Medical') return '/pharmacy';
  if (role === 'Nurse') return '/ip-rooms';
  if (role === 'CashCounter') return '/cash-counter';
  if (role === 'Accountant') return '/accounts';
  return '/';
}

function ProtectedRoute({ children, roles }) {
  const { user } = useAuth();
  if (!user) return <Navigate to="/login" replace />;
  if (roles && !roles.includes(user.role)) {
    return <Navigate to={getLandingRoute(user.role)} replace />;
  }
  return children;
}

function DashboardOrRedirect() {
  const { user } = useAuth();
  if (user?.role === 'Pharmacy' || user?.role === 'Medical') return <Navigate to="/pharmacy" replace />;
  if (user?.role === 'Nurse') return <Navigate to="/ip-rooms" replace />;
  if (user?.role === 'CashCounter') return <Navigate to="/cash-counter" replace />;
  if (user?.role === 'Accountant') return <Navigate to="/accounts" replace />;
  return <DashboardPage />;
}

export default function App() {
  return (
    <ThemeProvider>
      <AuthProvider>
        <BrowserRouter>
        <Routes>
          <Route path="/login" element={<LoginPage />} />
          <Route
            path="/"
            element={
              <ProtectedRoute>
                <Layout />
              </ProtectedRoute>
            }
          >
            <Route index element={<DashboardOrRedirect />} />
            <Route path="dashboard" element={<DashboardOrRedirect />} />
            <Route
              path="op"
              element={
                <ProtectedRoute roles={['Admin', 'Manager', 'Doctor', 'Reception']}>
                  <OPPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="op-queue"
              element={
                <ProtectedRoute roles={['Admin', 'Manager', 'Doctor', 'Reception']}>
                  <OPPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="ip-rooms"
              element={
                <ProtectedRoute roles={['Admin', 'Manager', 'Doctor', 'Nurse', 'Reception']}>
                  <IPPage />
                </ProtectedRoute>
              }
            />
            <Route path="admitted-patients" element={<Navigate to="/ip-rooms" replace />} />
            <Route
              path="ip"
              element={
                <ProtectedRoute roles={['Admin', 'Manager', 'Doctor', 'Nurse', 'Reception']}>
                  <IPPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="cash-counter"
              element={
                <ProtectedRoute roles={['Admin', 'Manager', 'Reception', 'CashCounter']}>
                  <CashCounterPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="pharmacy"
              element={
                <ProtectedRoute roles={['Admin', 'Manager', 'Pharmacy']}>
                  <PharmacyHubPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="medicine-sales"
              element={
                <ProtectedRoute roles={['Admin', 'Manager', 'Pharmacy']}>
                  <PharmacyHubPage defaultTab="pos" />
                </ProtectedRoute>
              }
            />
            <Route
              path="roster"
              element={
                <ProtectedRoute roles={['Admin', 'Manager', 'Nurse']}>
                  <RosterPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="accounts"
              element={
                <ProtectedRoute roles={['Admin', 'Manager', 'Accountant']}>
                  <FinanceHubPage defaultTab="accounts" />
                </ProtectedRoute>
              }
            />
            <Route
              path="ambulance"
              element={
                <ProtectedRoute roles={['Admin', 'Manager', 'Accountant']}>
                  <FinanceHubPage defaultTab="ambulance" />
                </ProtectedRoute>
              }
            />
            <Route
              path="salaries"
              element={
                <ProtectedRoute roles={['Admin', 'Manager', 'Accountant']}>
                  <FinanceHubPage defaultTab="salaries" />
                </ProtectedRoute>
              }
            />
            <Route
              path="users"
              element={
                <ProtectedRoute roles={['Admin', 'Manager', 'Accountant']}>
                  <FinanceHubPage defaultTab="users" />
                </ProtectedRoute>
              }
            />
          </Route>
        </Routes>
      </BrowserRouter>
    </AuthProvider>
    </ThemeProvider>
  );
}
