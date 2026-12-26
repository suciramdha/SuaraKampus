
import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'

function Complaints() {
  const navigate = useNavigate()

  const [complaints, setComplaints] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    async function fetchComplaints() {
      const token = localStorage.getItem('access_token')

      if (!token) {
        navigate('/login')
        return
      }

      try {
        const response = await fetch(
          'http://localhost:8080/api/complaints',
          {
            method: 'GET',
            headers: {
              Accept: 'application/json',
              Authorization: `Bearer ${token}`
            }
          }
        )

        const result = await response.json()

        if (!response.ok) {
          throw new Error(
            result.message || 'Gagal mengambil data pengaduan.'
          )
        }

        const data = Array.isArray(result)
          ? result
          : Array.isArray(result.data)
            ? result.data
            : []

        setComplaints(data)
      } catch (err) {
        setError(err.message || 'Tidak dapat terhubung ke server.')
      } finally {
        setLoading(false)
      }
    }

    fetchComplaints()
  }, [navigate])

  function getStatusClass(status) {
    if (status === 'diajukan') return 'status-submitted'
    if (status === 'diproses') return 'status-processing'
    if (status === 'selesai') return 'status-completed'
    return ''
  }

  function formatDate(date) {
    if (!date) return '-'

    return new Date(date).toLocaleString('id-ID', {
      dateStyle: 'medium',
      timeStyle: 'short'
    })
  }

  return (
    <div className="complaints-page">
      <header className="complaints-page-header">
        <div>
          <span className="header-label">HALAMAN MAHASISWA</span>
          <h1>Pengaduan Saya</h1>
          <p>Pantau semua pengaduan yang telah kamu kirim.</p>
        </div>

        <button
          className="new-complaint-button"
          onClick={() => navigate('/complaints/create')}
        >
          + Buat Pengaduan
        </button>
      </header>

      <section className="complaints-list-section">
        <div className="complaints-list-heading">
          <div>
            <h2>Daftar Pengaduan</h2>
            <p>Total {complaints.length} pengaduan</p>
          </div>
        </div>

        {loading && (
          <div className="complaints-message">
            Memuat data pengaduan...
          </div>
        )}

        {error && (
          <div className="complaints-message complaints-error">
            {error}
          </div>
        )}

        {!loading && !error && complaints.length === 0 && (
          <div className="complaints-empty">
            <div className="empty-icon">▤</div>
            <h3>Belum ada pengaduan</h3>
            <p>
              Kamu belum mengirim pengaduan.
              Klik tombol Buat Pengaduan untuk mulai menyampaikan aspirasi.
            </p>
            <button
              className="new-complaint-button"
              onClick={() => navigate('/complaints/create')}
            >
              Buat Pengaduan
            </button>
          </div>
        )}

        {!loading && !error && complaints.length > 0 && (
          <div className="complaints-card-list">
            {complaints.map((complaint) => (
              <article
                className="complaint-item-card"
                key={complaint.id}
              >
                <div className="complaint-item-top">
                  <div>
                    <span className="complaint-id">
                      Pengaduan #{complaint.id}
                    </span>
                    <h3>{complaint.category}</h3>
                  </div>

                  <span
                    className={`complaint-status ${getStatusClass(complaint.status)}`}
                  >
                    {complaint.status}
                  </span>
                </div>

                <p className="complaint-description">
                  {complaint.description}
                </p>

                <div className="complaint-date">
                  Dikirim: {formatDate(complaint.created_at)}
                </div>

                <button
                  className="complaint-detail-button"
                  onClick={() => navigate(`/complaints/${complaint.id}`)}
                >
                  Lihat Detail →
                </button>
              </article>
            ))}
          </div>
        )}
      </section>

      <button
        className="complaints-back-button"
        onClick={() => navigate('/')}
      >
        Kembali ke Dashboard
      </button>
    </div>
  )
}

export default Complaints
