import { useEffect, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'

function StaffComplaintDetail() {
  const { id } = useParams()
  const navigate = useNavigate()

  const [complaint, setComplaint] = useState(null)
  const [responseText, setResponseText] = useState('')
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')

  const token = localStorage.getItem('access_token')

  useEffect(() => {
    async function fetchDetail() {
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
  }, [id, navigate, token])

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

  async function handleUpdateStatus() {
    if (!complaint) return

    const nextStatus =
      complaint.status === 'diajukan'
        ? 'diproses'
        : complaint.status === 'diproses'
          ? 'selesai'
          : null

    if (!nextStatus) return

    if (!responseText.trim()) {
      setError('Tanggapan petugas wajib diisi.')
      return
    }

    setError('')
    setSuccess('')
    setSaving(true)

    try {
      const response = await fetch(
        `http://localhost:8080/api/complaints/${encodeURIComponent(id)}/status`,
        {
          method: 'PUT',
          headers: {
            'Content-Type': 'application/json',
            Accept: 'application/json',
            Authorization: `Bearer ${token}`
          },
          body: JSON.stringify({
            status: nextStatus,
            response: responseText.trim()
          })
        }
      )

      const result = await response.json()

      if (!response.ok) {
        throw new Error(
          result.message || 'Gagal memperbarui status pengaduan.'
        )
      }

      setComplaint(result.data ?? result)
      setResponseText('')
      setSuccess('Status pengaduan berhasil diperbarui.')
    } catch (err) {
      setError(err.message || 'Tidak dapat terhubung ke server.')
    } finally {
      setSaving(false)
    }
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

  if (error && !complaint) {
    return (
      <main className="detail-page">
        <div className="detail-message detail-error">
          {error}
        </div>

        <button
          className="complaints-back-button"
          onClick={() => navigate('/staff')}
        >
          Kembali ke Dashboard Petugas
        </button>
      </main>
    )
  }

  if (!complaint) return null

  const histories = complaint.histories || []

  const nextStatus =
    complaint.status === 'diajukan'
      ? 'diproses'
      : complaint.status === 'diproses'
        ? 'selesai'
        : null

  return (
    <main className="detail-page">
      <header className="detail-header">
        <div>
          <span className="header-label">HALAMAN PETUGAS</span>
          <h1>Detail Pengaduan</h1>
          <p>Periksa dan tindak lanjuti pengaduan mahasiswa.</p>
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
          <span className="detail-label">
            Pelapor
          </span>
          <p>
            {complaint.is_anonymous
              ? 'Anonim'
              : (complaint.student_name || 'Tidak diketahui')}
          </p>
        </div>

        <div className="detail-information">
          <span className="detail-label">
            Deskripsi Pengaduan
          </span>
          <p>{complaint.description}</p>
        </div>

        <div className="detail-information">
          <span className="detail-label">
            Tanggal Pengajuan
          </span>
          <p>{formatDate(complaint.created_at)}</p>
        </div>
      </section>

      <section className="detail-card">
        <div className="history-heading">
          <h2>Tindak Lanjut Petugas</h2>
          <p>
            Berikan tanggapan dan perbarui status pengaduan
            sesuai tahap penanganannya.
          </p>
        </div>

        {complaint.status === 'selesai' ? (
          <div className="complaints-message">
            Pengaduan ini sudah selesai ditangani.
          </div>
        ) : (
          <>
            <div className="detail-information">
              <span className="detail-label">
                Status Berikutnya
              </span>
              <p>
                {complaint.status} → {nextStatus}
              </p>
            </div>

            <div className="form-group">
              <label htmlFor="staff-response">
                Tanggapan Petugas
              </label>
              <textarea
                id="staff-response"
                rows={5}
                value={responseText}
                onChange={(event) =>
                  setResponseText(event.target.value)
                }
                placeholder="Tuliskan tanggapan atau tindak lanjut pengaduan..."
                required
              />
            </div>

            {error && (
              <p className="complaints-error" role="alert">
                {error}
              </p>
            )}

            {success && (
              <p className="complaint-success" role="status">
                {success}
              </p>
            )}

            <button
              className="new-complaint-button"
              onClick={handleUpdateStatus}
              disabled={saving}
            >
              {saving
                ? 'Menyimpan...'
                : nextStatus === 'diproses'
                  ? 'Mulai Proses Pengaduan'
                  : 'Tandai Pengaduan Selesai'}
            </button>
          </>
        )}
      </section>

      <section className="detail-card history-card">
        <div className="history-heading">
          <h2>Riwayat Pengaduan</h2>
          <p>
            Catatan seluruh perubahan status dan tanggapan petugas.
          </p>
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
                      Perubahan status: {history.old_status} →{' '}
                      {history.new_status}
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
        onClick={() => navigate('/staff')}
      >
        Kembali ke Dashboard Petugas
      </button>
    </main>
  )
}

export default StaffComplaintDetail
