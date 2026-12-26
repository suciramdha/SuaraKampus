
import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'

function Login() {
  const navigate = useNavigate()

  const [formData, setFormData] = useState({
    email: '',
    password: ''
  })

  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  function handleChange(event) {
    const { name, value } = event.target

    setFormData((previous) => ({
      ...previous,
      [name]: value
    }))
  }

  async function handleSubmit(event) {
    event.preventDefault()

    setError('')
    setLoading(true)

    try {
      const response = await fetch(
        'http://localhost:8080/api/auth/login',
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Accept: 'application/json'
          },
          body: JSON.stringify(formData)
        }
      )

      const result = await response.json()

      if (!response.ok) {
        throw new Error(
          result.message || 'Email atau password salah.'
        )
      }

      if (!result.access_token || !result.user) {
        throw new Error('Data login dari server tidak lengkap.')
      }

      if (
        result.user.role !== 'mahasiswa' &&
        result.user.role !== 'staff'
      ) {
        throw new Error('Role pengguna tidak dikenali.')
      }

      // Simpan token dan informasi pengguna
      localStorage.setItem('access_token', result.access_token)
      localStorage.setItem('user', JSON.stringify(result.user))

      // Arahkan sesuai role pengguna
      if (result.user.role === 'staff') {
        navigate('/staff', { replace: true })
      } else {
        navigate('/', { replace: true })
      }

    } catch (err) {
      setError(
        err.message || 'Tidak dapat terhubung ke server.'
      )
    } finally {
      setLoading(false)
    }
  }

  return (
    <main className="auth-page">
      <section className="auth-card">
        <div className="auth-brand">
          <div className="brand-icon">SK</div>
          <h1>SuaraKampus</h1>
          <p>Ruang aman untuk menyampaikan aspirasi.</p>
        </div>

        <div className="auth-heading">
          <h2>Selamat Datang</h2>
          <p>Masuk ke akun SuaraKampus Anda.</p>
        </div>

        <form className="auth-form" onSubmit={handleSubmit}>
          <div className="form-group">
            <label htmlFor="email">Email</label>
            <input
              id="email"
              name="email"
              type="email"
              placeholder="Masukkan email"
              value={formData.email}
              onChange={handleChange}
              autoComplete="email"
              required
            />
          </div>

          <div className="form-group">
            <label htmlFor="password">Password</label>
            <input
              id="password"
              name="password"
              type="password"
              placeholder="Masukkan password"
              value={formData.password}
              onChange={handleChange}
              autoComplete="current-password"
              required
            />
          </div>

          {error && (
            <p
              role="alert"
              style={{
                color: '#dc2626',
                fontSize: '13px'
              }}
            >
              {error}
            </p>
          )}

          <button
            type="submit"
            className="auth-button"
            disabled={loading}
          >
            {loading ? 'Memproses...' : 'Masuk'}
          </button>
        </form>

        <p className="auth-footer">
          Belum punya akun?{' '}
          <Link to="/register">Daftar sekarang</Link>
        </p>

        <p className="auth-security">
          Data dan privasi Anda kami lindungi.
        </p>
      </section>
    </main>
  )
}

export default Login
