
import { useState } from 'react'
import { Link } from 'react-router-dom'

function Register() {
  const [formData, setFormData] = useState({
    name: '',
    email: '',
    password: ''
  })

  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')

  // Mengubah nilai input
  function handleChange(event) {
    const { name, value } = event.target

    setFormData({
      ...formData,
      [name]: value
    })
  }

  // Mengirim data registrasi ke API Gateway
  async function handleSubmit(event) {
    event.preventDefault()

    setError('')
    setSuccess('')
    setLoading(true)

    try {
      const response = await fetch(
        'http://localhost:8080/api/auth/register',
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Accept': 'application/json'
          },
          body: JSON.stringify(formData)
        }
      )

      const result = await response.json()

      if (!response.ok) {
        if (result.errors) {
          const validationMessages = Object.values(result.errors)
            .flat()
            .join(' ')

          throw new Error(validationMessages)
        }

        throw new Error(
          result.message || 'Registrasi gagal. Silakan coba lagi.'
        )
      }

      setSuccess('Registrasi berhasil! Silakan masuk menggunakan akun Anda.')

      setFormData({
        name: '',
        email: '',
        password: ''
      })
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
          <h2>Buat Akun</h2>
          <p>Daftarkan diri Anda untuk menggunakan SuaraKampus.</p>
        </div>

        <form className="auth-form" onSubmit={handleSubmit}>
          <div className="form-group">
            <label htmlFor="name">Nama Lengkap</label>
            <input
              id="name"
              name="name"
              type="text"
              placeholder="Masukkan nama lengkap"
              value={formData.name}
              onChange={handleChange}
              maxLength={100}
              required
            />
          </div>

          <div className="form-group">
            <label htmlFor="email">Email</label>
            <input
              id="email"
              name="email"
              type="email"
              placeholder="Masukkan email"
              value={formData.email}
              onChange={handleChange}
              required
            />
          </div>

          <div className="form-group">
            <label htmlFor="password">Password</label>
            <input
              id="password"
              name="password"
              type="password"
              placeholder="Minimal 8 karakter"
              value={formData.password}
              onChange={handleChange}
              minLength={8}
              required
            />
          </div>

          {error && (
            <p role="alert" style={{ color: '#dc2626', fontSize: '13px' }}>
              {error}
            </p>
          )}

          {success && (
            <p role="status" style={{ color: '#15803d', fontSize: '13px' }}>
              {success}
            </p>
          )}

          <button
            type="submit"
            className="auth-button"
            disabled={loading}
          >
            {loading ? 'Memproses...' : 'Daftar'}
          </button>
        </form>

        <p className="auth-footer">
          Sudah punya akun? <Link to="/login">Masuk sekarang</Link>
        </p>

        <p className="auth-security">
          Pendaftaran akun mahasiswa SuaraKampus.
        </p>
      </section>
    </main>
  )
}

export default Register
