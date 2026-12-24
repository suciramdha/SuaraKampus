import 'dotenv/config'
import express from 'express'
import {
  authenticateToken,
  authorizeRoles
} from './middleware/auth.js'

const app = express()

const PORT = process.env.PORT || 8080

// Middleware JSON
app.use(express.json())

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

// Endpoint khusus pengguna yang sudah login
app.get('/profile', authenticateToken, (req, res) => {
  res.json({
    message: 'Autentikasi berhasil',
    user: req.user
  })
})

// Endpoint khusus staf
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

// Endpoint pengujian JSON
app.post('/test', (req, res) => {
  res.json({
    message: 'Data JSON berhasil diterima',
    receivedData: req.body
  })
})

// Menjalankan server
app.listen(PORT, () => {
  console.log(`API Gateway berjalan di http://localhost:${PORT}`)
})
