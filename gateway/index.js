import 'dotenv/config'
import express from 'express'
import cors from 'cors'

import {
  authenticateToken,
  authorizeRoles
} from './middleware/auth.js'

import {
  resilientFetch,
  getCircuitStatus
} from './resilience.js'

import { logger } from './logger.js'
import { requestLogger } from './requestLogger.js'

// ==========================================
// KONFIGURASI
// ==========================================

const app = express()

const PORT = process.env.PORT || 8080
const COMPLAINT_SERVICE_URL = process.env.COMPLAINT_SERVICE_URL
const RESOLUTION_SERVICE_URL = process.env.RESOLUTION_SERVICE_URL

if (!COMPLAINT_SERVICE_URL) {
  throw new Error('COMPLAINT_SERVICE_URL belum diatur di file .env')
}

if (!RESOLUTION_SERVICE_URL) {
  throw new Error('RESOLUTION_SERVICE_URL belum diatur di file .env')
}

// ==========================================
// MIDDLEWARE
// ==========================================

app.use(cors({
  origin: 'http://localhost:5173',
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
  allowedHeaders: [
    'Content-Type',
    'Authorization',
    'X-Request-Id'
  ],
  exposedHeaders: ['X-Request-Id']
}))

app.use(express.json())

// Structured request logging
app.use(requestLogger)

// ==========================================
// HELPER RESPONSE UPSTREAM
// ==========================================

async function sendUpstreamResponse(response, res) {
  const responseText = await response.text()

  let data

  try {
    data = responseText ? JSON.parse(responseText) : null
  } catch {
    data = { message: responseText }
  }

  return res.status(response.status).json(data)
}

// ==========================================
// FORWARDING KE COMPLAINT SERVICE
// ==========================================

async function forwardToComplaintService(req, res, endpoint) {
  try {
    const headers = {
      Accept: 'application/json',
      'X-Request-Id': req.requestId
    }

    if (req.headers.authorization) {
      headers.Authorization = req.headers.authorization
    }

    if (!['GET', 'HEAD'].includes(req.method)) {
      headers['Content-Type'] = 'application/json'
    }

    const response = await resilientFetch({
      serviceName: 'complaint-service',
      url: `${COMPLAINT_SERVICE_URL}${endpoint}`,
      options: {
        method: req.method,
        headers,
        body: ['GET', 'HEAD'].includes(req.method)
          ? undefined
          : JSON.stringify(req.body ?? {})
      },
      timeoutMs: 5000,
      maxRetries: 2,
      failureThreshold: 3,
      resetTimeoutMs: 15000
    })

    return await sendUpstreamResponse(response, res)

  } catch (error) {
    logger.error('Complaint Service request failed', {
      request_id: req.requestId,
      error: error.message,
      error_code: error.code || null
    })

    return res.status(503).json({
      message: error.code === 'CIRCUIT_OPEN'
        ? 'Complaint Service sementara dihentikan oleh Circuit Breaker.'
        : 'Complaint Service sedang tidak tersedia.'
    })
  }
}

// ==========================================
// FORWARDING KE RESOLUTION SERVICE
// ==========================================

async function forwardToResolutionService(req, res, endpoint) {
  try {
    const headers = {
      Accept: 'application/json',
      'X-Request-Id': req.requestId
    }

    if (req.headers.authorization) {
      headers.Authorization = req.headers.authorization
    }

    if (!['GET', 'HEAD'].includes(req.method)) {
      headers['Content-Type'] = 'application/json'
    }

    const response = await resilientFetch({
      serviceName: 'resolution-service',
      url: `${RESOLUTION_SERVICE_URL}${endpoint}`,
      options: {
        method: req.method,
        headers,
        body: ['GET', 'HEAD'].includes(req.method)
          ? undefined
          : JSON.stringify(req.body ?? {})
      },
      timeoutMs: 5000,
      maxRetries: 2,
      failureThreshold: 3,
      resetTimeoutMs: 15000
    })

    return await sendUpstreamResponse(response, res)

  } catch (error) {
    logger.error('Resolution Service request failed', {
      request_id: req.requestId,
      error: error.message,
      error_code: error.code || null
    })

    return res.status(503).json({
      message: error.code === 'CIRCUIT_OPEN'
        ? 'Resolution Service sementara dihentikan oleh Circuit Breaker.'
        : 'Resolution Service sedang tidak tersedia.'
    })
  }
}

// ==========================================
// ENDPOINT UTAMA
// ==========================================

app.get('/', (req, res) => {
  res.json({
    message: 'API Gateway SuaraKampus aktif',
    status: 'success'
  })
})

app.get('/health', (req, res) => {
  res.status(200).json({
    service: 'API Gateway',
    status: 'healthy'
  })
})

// ==========================================
// MONITORING CIRCUIT BREAKER
// ==========================================

app.get('/health/circuits', (req, res) => {
  res.status(200).json({
    service: 'API Gateway',
    circuits: getCircuitStatus()
  })
})

// ==========================================
// AUTHENTICATION
// ==========================================

app.post('/api/auth/register', (req, res) => {
  return forwardToComplaintService(req, res, '/api/register')
})

app.post('/api/auth/login', (req, res) => {
  return forwardToComplaintService(req, res, '/api/login')
})

app.get('/profile', authenticateToken, (req, res) => {
  res.json({
    message: 'Autentikasi berhasil',
    user: req.user
  })
})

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
app.get('/api/complaints', authenticateToken, (req, res) => {
  return forwardToComplaintService(req, res, '/api/complaints')
})

// Mengambil detail pengaduan
app.get('/api/complaints/:id', authenticateToken, (req, res) => {
  return forwardToComplaintService(
    req,
    res,
    `/api/complaints/${encodeURIComponent(req.params.id)}`
  )
})

// Mengubah status pengaduan: khusus staff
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

// ==========================================
// RESOLUTION API
// ==========================================

// Membuat catatan tindak lanjut: khusus staff
app.post(
  '/api/resolutions',
  authenticateToken,
  authorizeRoles('staff'),
  (req, res) => {
    return forwardToResolutionService(req, res, '/resolutions')
  }
)

// Mengambil catatan tindak lanjut
app.get(
  '/api/resolutions/:complaint_id',
  authenticateToken,
  (req, res) => {
    return forwardToResolutionService(
      req,
      res,
      `/resolutions/${encodeURIComponent(req.params.complaint_id)}`
    )
  }
)

// ==========================================
// PENGUJIAN JSON
// ==========================================

app.post('/test', (req, res) => {
  res.json({
    message: 'Data JSON berhasil diterima',
    receivedData: req.body
  })
})

// ==========================================
// ERROR HANDLER
// ==========================================

app.use((err, req, res, next) => {
  logger.error('Unhandled Gateway error', {
    request_id: req.requestId || null,
    error: err.message
  })

  if (res.headersSent) {
    return next(err)
  }

  return res.status(500).json({
    message: 'Terjadi kesalahan internal pada API Gateway.'
  })
})

// ==========================================
// MENJALANKAN GATEWAY
// ==========================================

app.listen(PORT, () => {
  logger.info('API Gateway started', {
    port: PORT
  })
})
