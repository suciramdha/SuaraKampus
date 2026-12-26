
import {
  BrowserRouter,
  Routes,
  Route,
  Navigate
} from 'react-router-dom'

import Login from './pages/Login'
import Register from './pages/Register'
import Dashboard from './pages/Dashboard'
import StaffDashboard from './pages/StaffDashboard'
import ComplaintCreate from './pages/ComplaintCreate'
import Complaints from './pages/Complaints'
import ComplaintDetail from './pages/ComplaintDetail'
import StaffComplaintDetail from './pages/StaffComplaintDetail'

import './App.css'

function getHomePath() {
  const user = JSON.parse(localStorage.getItem('user') || '{}')

  return user.role === 'staff' ? '/staff' : '/'
}

function ProtectedRoute({ children, allowedRole }) {
  const token = localStorage.getItem('access_token')
  const user = JSON.parse(localStorage.getItem('user') || '{}')

  if (!token) {
    return <Navigate to="/login" replace />
  }

  if (allowedRole && user.role !== allowedRole) {
    return <Navigate to={getHomePath()} replace />
  }

  return children
}

function App() {
  return (
    <BrowserRouter>
      <Routes>
        {/* Dashboard Mahasiswa */}
        <Route
          path="/"
          element={
            <ProtectedRoute allowedRole="mahasiswa">
              <Dashboard />
            </ProtectedRoute>
          }
        />

        {/* Dashboard Petugas */}
        <Route
          path="/staff"
          element={
            <ProtectedRoute allowedRole="staff">
              <StaffDashboard />
            </ProtectedRoute>
          }
        />

        {/* Fitur Mahasiswa */}
        <Route
          path="/complaints/create"
          element={
            <ProtectedRoute allowedRole="mahasiswa">
              <ComplaintCreate />
            </ProtectedRoute>
          }
        />

        <Route
          path="/complaints"
          element={
            <ProtectedRoute allowedRole="mahasiswa">
              <Complaints />
            </ProtectedRoute>
          }
        />

        <Route
          path="/complaints/:id"
          element={
            <ProtectedRoute allowedRole="mahasiswa">
              <ComplaintDetail />
            </ProtectedRoute>
          }
        />

        {/* Detail Pengaduan Petugas */}
        <Route
          path="/staff/complaints/:id"
          element={
            <ProtectedRoute allowedRole="staff">
              <StaffComplaintDetail />
            </ProtectedRoute>
          }
        />

        {/* Autentikasi */}
        <Route path="/login" element={<Login />} />
        <Route path="/register" element={<Register />} />

        {/* Halaman Tidak Ditemukan */}
        <Route
          path="*"
          element={<Navigate to="/" replace />}
        />
      </Routes>
    </BrowserRouter>
  )
}

export default App
