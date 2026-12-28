import jwt from 'jsonwebtoken'
import { logger } from '../logger.js'

export function authenticateToken(req, res, next) {
  const authHeader = req.headers.authorization

  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    logger.warn('Authentication token missing', {
      request_id: req.requestId || null,
      method: req.method,
      path: req.originalUrl
    })

    return res.status(401).json({
      message: 'Token tidak ditemukan. Silakan login.'
    })
  }

  const token = authHeader.split(' ')[1]

  try {
    const decoded = jwt.verify(
      token,
      process.env.JWT_SECRET,
      {
        algorithms: ['HS256'],
        issuer: 'suara-kampus'
      }
    )

    req.user = decoded

    next()
  } catch (error) {
    logger.warn('JWT authentication failed', {
      request_id: req.requestId || null,
      method: req.method,
      path: req.originalUrl,
      error: error.message
    })

    return res.status(401).json({
      message: 'Token tidak valid atau sudah kedaluwarsa.'
    })
  }
}

export function authorizeRoles(...allowedRoles) {
  return (req, res, next) => {
    if (!req.user) {
      logger.warn('Authorization without authenticated user', {
        request_id: req.requestId || null,
        method: req.method,
        path: req.originalUrl
      })

      return res.status(401).json({
        message: 'Silakan login terlebih dahulu.'
      })
    }

    if (!allowedRoles.includes(req.user.role)) {
      logger.warn('Role authorization denied', {
        request_id: req.requestId || null,
        method: req.method,
        path: req.originalUrl,
        user_role: req.user.role,
        allowed_roles: allowedRoles
      })

      return res.status(403).json({
        message: 'Anda tidak memiliki izin untuk mengakses fitur ini.'
      })
    }

    next()
  }
}
