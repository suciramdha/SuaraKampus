import jwt from 'jsonwebtoken'

export function authenticateToken(req, res, next) {
  // Mengambil header Authorization
  const authHeader = req.headers.authorization

  // Memeriksa apakah token tersedia
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({
      message: 'Token tidak ditemukan. Silakan login.'
    })
  }

  // Mengambil token setelah kata Bearer
  const token = authHeader.split(' ')[1]

  // Memeriksa apakah token valid
  try {
    const decoded = jwt.verify(
      token,
      process.env.JWT_SECRET
    )

    // Menyimpan informasi pengguna ke request
    req.user = decoded

    // Melanjutkan ke endpoint berikutnya
    next()
  } catch (error) {
    return res.status(401).json({
      message: 'Token tidak valid atau sudah kedaluwarsa.'
    })
  }
}

export function authorizeRoles(...allowedRoles) {
  return (req, res, next) => {
    // Memastikan pengguna sudah terautentikasi
    if (!req.user) {
      return res.status(401).json({
        message: 'Silakan login terlebih dahulu.'
      })
    }

    // Memeriksa role pengguna
    if (!allowedRoles.includes(req.user.role)) {
      return res.status(403).json({
        message: 'Anda tidak memiliki izin untuk mengakses fitur ini.'
      })
    }

    next()
  }
}
