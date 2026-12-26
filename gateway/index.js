
import 'dotenv/config'
import express from 'express'
import cors from 'cors'

import {
  authenticateToken,
  authorizeRoles
} from './middleware/auth.js'

const app = express()

const PORT = process.env.PORT || 8080
const COMPLAINT_SERVICE_URL = process.env.COMPLAINT_SERVICE_URL

if (!COMPLAINT_SERVICE_URL) {
  throw new Error('COMPLAINT_SERVICE_URL belum diatur di file .env')
}

app.use(cors({
  origin: 'http://localhost:5173',
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization']
}))

app.use(express.json())

// Meneruskan request ke Complaint Service
async function forwardToComplaintService(req, res, endpoint) {
  try {
    const headers = {
      'Accept': 'application/json'
    }

    if (req.headers.authorization) {
      headers.Authorization = req.headers.authorization
    }

    if (!['GET', 'HEAD'].includes(req.method)) {
      headers['Content-Type'] = 'application/json'
    }

    const response = await fetch(
      `${COMPLAINT_SERVICE_URL}${endpoint}`,
      {
        method: req.method,
        headers,
        body: ['GET', 'HEAD'].includes(req.method)
          ? undefined
          : JSON.stringify(req.body ?? {}),
        signal: AbortSignal.timeout(5000)
      }
    )

    const responseText = await response.text()

    let data

    try {
      data = responseText ? JSON.parse(responseText) : null
    } catch {
      data = { message: responseText }
    }

    return res.status(response.status).json(data)
  } catch (error) {
    console.error('Complaint Service Error:', error.message)

    return res.status(503).json({
      message: 'Complaint Service sedang tidak tersedia.'
    })
  }
}

// Endpoint utama
app.get('/', (req, res) => {
  res.json({
    message: 'API Gateway SuaraKampus aktif',
    status: 'success'
  })
})

// Health check
app.get('/health', (req, res) => {
  res.status(200).json({
    service: 'API Gateway',
    status: 'healthy'
  })
})

// Register
app.post('/api/auth/register', (req, res) => {
  return forwardToComplaintService(req, res, '/api/register')
})

// Login
app.post('/api/auth/login', (req, res) => {
  return forwardToComplaintService(req, res, '/api/login')
})

// Profile
app.get('/profile', authenticateToken, (req, res) => {
  res.json({
    message: 'Autentikasi berhasil',
    user: req.user
  })
})

// Dashboard staff
app.get(
  '/staff/dashboard',
  authenticateToken,
  authorizeRoles('staff'),
  (req, res) => {
    res.json({
      message: 'Selamat datang di dashboard staf'
    })
  }
)

// ==========================================
// COMPLAINT API
// ==========================================

// Membuat pengaduan: khusus mahasiswa
app.post(
  '/api/complaints',
  authenticateToken,
  authorizeRoles('mahasiswa'),
  (req, res) => {
    return forwardToComplaintService(req, res, '/api/complaints')
  }
)

// Mengambil daftar pengaduan
app.get(
  '/api/complaints',
  authenticateToken,
  (req, res) => {
    return forwardToComplaintService(req, res, '/api/complaints')
  }
)

// Melihat detail pengaduan
app.get(
  '/api/complaints/:id',
  authenticateToken,
  (req, res) => {
    return forwardToComplaintService(
      req,
      res,
      `/api/complaints/${encodeURIComponent(req.params.id)}`
    )
  }
)

// Memperbarui status: khusus staff
app.put(
  '/api/complaints/:id/status',
  authenticateToken,
  authorizeRoles('staff'),
  (req, res) => {
    return forwardToComplaintService(
      req,
      res,
      `/api/complaints/${encodeURIComponent(req.params.id)}/status`
    )
  }
)

// Pengujian JSON
app.post('/test', (req, res) => {
  res.json({
    message: 'Data JSON berhasil diterima',
    receivedData: req.body
  })
})

// Menjalankan Gateway
app.listen(PORT, () => {
  console.log(`API Gateway berjalan di http://localhost:${PORT}`)
  console.log(`Complaint Service: ${COMPLAINT_SERVICE_URL}`)
})
