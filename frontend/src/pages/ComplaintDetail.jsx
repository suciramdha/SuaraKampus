
import { useEffect, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'

function ComplaintDetail() {
  const { id } = useParams()
  const navigate = useNavigate()

  const [complaint, setComplaint] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    async function fetchDetail() {
      const token = localStorage.getItem('access_token')

      if (!token) {
        navigate('/login')
        return
      }

      try {
        const response = await fetch(
          `http://localhost:8080/api/complaints/${encodeURIComponent(id)}`,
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
            result.message || 'Gagal mengambil detail pengaduan.'
          )
        }

        setComplaint(result.data ?? result)
      } catch (err) {
        setError(err.message || 'Tidak dapat terhubung ke server.')
      } finally {
        setLoading(false)
      }
    }

    fetchDetail()
  }, [id, navigate])

  function formatDate(date) {
    if (!date) return '-'

    return new Date(date).toLocaleString('id-ID', {
      dateStyle: 'long',
      timeStyle: 'short'
    })
  }

  function getStatusClass(status) {
    if (status === 'diajukan') return 'status-submitted'
    if (status === 'diproses') return 'status-processing'
    if (status === 'selesai') return 'status-completed'
    return ''
  }

  if (loading) {
    return (
      <main className="detail-page">
        <div className="detail-message">
          Memuat detail pengaduan...
        </div>
      </main>
    )
  }

  if (error) {
    return (
      <main className="detail-page">
        <div className="detail-message detail-error">
          {error}
        </div>
        <button
          className="complaints-back-button"
          onClick={() => navigate('/complaints')}
        >
          Kembali ke Pengaduan Saya
        </button>
      </main>
    )
  }

  if (!complaint) return null

  const histories = complaint.histories || []

  return (
    <main className="detail-page">
      <header className="detail-header">
        <div>
          <span className="header-label">HALAMAN MAHASISWA</span>
          <h1>Detail Pengaduan</h1>
          <p>Informasi dan perkembangan pengaduan kamu.</p>
        </div>
      </header>

      <section className="detail-card">
        <div className="detail-card-top">
          <div>
            <span className="complaint-id">
              Pengaduan #{complaint.id}
            </span>
            <h2>{complaint.category}</h2>
          </div>

          <span
            className={`complaint-status ${getStatusClass(complaint.status)}`}
          >
            {complaint.status}
          </span>
        </div>

        <div className="detail-information">
          <span className="detail-label">Deskripsi Pengaduan</span>
          <p>{complaint.description}</p>
        </div>

        <div className="detail-information">
          <span className="detail-label">Tanggal Pengajuan</span>
          <p>{formatDate(complaint.created_at)}</p>
        </div>
      </section>

      <section className="detail-card history-card">
        <div className="history-heading">
          <h2>Riwayat Pengaduan</h2>
          <p>Perkembangan penanganan pengaduan kamu.</p>
        </div>

        {histories.length === 0 ? (
          <p className="history-empty">
            Belum ada riwayat pengaduan.
          </p>
        ) : (
          <div className="history-list">
            {histories.map((history) => (
              <article className="history-item" key={history.id}>
                <div className="history-marker" />

                <div className="history-content">
                  <span
                    className={`complaint-status ${getStatusClass(history.new_status)}`}
                  >
                    {history.new_status}
                  </span>

                  {history.old_status && (
                    <p className="history-transition">
                      Perubahan status: {history.old_status} → {history.new_status}
                    </p>
                  )}

                  {history.staff_name && (
                    <p>
                      Petugas: <strong>{history.staff_name}</strong>
                    </p>
                  )}

                  {history.response && (
                    <div className="history-response">
                      <span className="detail-label">
                        Tanggapan Petugas
                      </span>
                      <p>{history.response}</p>
                    </div>
                  )}

                  <span className="history-date">
                    {formatDate(history.created_at)}
                  </span>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>

      <button
        className="complaints-back-button"
        onClick={() => navigate('/complaints')}
      >
        Kembali ke Pengaduan Saya
      </button>
    </main>
  )
}

export default ComplaintDetail
