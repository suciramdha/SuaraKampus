import { useState } from 'react'
import { useNavigate } from 'react-router-dom'

function ComplaintCreate() {
  const navigate = useNavigate()

  const [formData, setFormData] = useState({
    title: '',
    category: '',
    description: '',
    is_anonymous: false
  })

  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')

  function handleChange(event) {
    const { name, value, type, checked } = event.target

    setFormData((previous) => ({
      ...previous,
      [name]: type === 'checkbox' ? checked : value
    }))
  }

  async function handleSubmit(event) {
    event.preventDefault()

    setError('')
    setSuccess('')

    const token = localStorage.getItem('access_token')

    if (!token) {
      navigate('/login')
      return
    }

    setLoading(true)

    try {
      const response = await fetch(
        'http://localhost:8080/api/complaints',
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Accept': 'application/json',
            'Authorization': `Bearer ${token}`
          },
          body: JSON.stringify(formData)
        }
      )

      const result = await response.json()

      if (!response.ok) {
        if (result.errors) {
          const messages = Object.values(result.errors)
            .flat()
            .join(' ')

          throw new Error(messages)
        }

        throw new Error(
          result.message || 'Pengaduan gagal dikirim.'
        )
      }

      setSuccess('Pengaduan berhasil dikirim!')

      setFormData({
        title: '',
        category: '',
        description: '',
        is_anonymous: false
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
      <section className="auth-card complaint-form-card">

        <div className="auth-brand">
          <div className="brand-icon">SK</div>
          <h1>SuaraKampus</h1>
          <p>Ruang aman untuk menyampaikan aspirasi.</p>
        </div>

        <div className="auth-heading">
          <h2>Buat Pengaduan</h2>
          <p>
            Sampaikan kendala atau permasalahan
            yang kamu alami di lingkungan kampus.
          </p>
        </div>

        <form
          className="auth-form"
          onSubmit={handleSubmit}
        >
          <div className="form-group">
            <label htmlFor="title">
              Judul Pengaduan
            </label>

            <input
              type="text"
              id="title"
              name="title"
              value={formData.title}
              onChange={handleChange}
              placeholder="Contoh: Proyektor ruang kelas rusak"
              maxLength={255}
              required
            />
          </div>

          <div className="form-group">
            <label htmlFor="category">
              Kategori Pengaduan
            </label>

            <select
              id="category"
              name="category"
              value={formData.category}
              onChange={handleChange}
              required
            >
              <option value="">Pilih kategori pengaduan</option>
              <option value="Akademik">Akademik</option>
              <option value="Fasilitas">Fasilitas</option>
              <option value="Administrasi">Administrasi</option>
              <option value="Lainnya">Lainnya</option>
            </select>
          </div>

          <div className="form-group">
            <label htmlFor="description">
              Deskripsi Pengaduan
            </label>

            <textarea
              id="description"
              name="description"
              value={formData.description}
              onChange={handleChange}
              placeholder="Jelaskan permasalahan yang ingin kamu sampaikan..."
              rows={6}
              required
            />
          </div>

          <div className="form-group">
            <label>
              <input
                type="checkbox"
                name="is_anonymous"
                checked={formData.is_anonymous}
                onChange={handleChange}
              />
              Kirim sebagai anonim
            </label>

            <p>
              Identitas kamu tetap tersimpan secara internal,
              tetapi tidak ditampilkan kepada petugas.
            </p>
          </div>

          {error && (
            <p role="alert" className="complaint-error">
              {error}
            </p>
          )}

          {success && (
            <p role="status" className="complaint-success">
              {success}
            </p>
          )}

          <button
            type="submit"
            className="auth-button"
            disabled={loading}
          >
            {loading ? 'Mengirim...' : 'Kirim Pengaduan'}
          </button>

          <button
            type="button"
            className="complaint-back-button"
            onClick={() => navigate('/')}
          >
            Kembali ke Dashboard
          </button>
        </form>

      </section>
    </main>
  )
}

export default ComplaintCreate
