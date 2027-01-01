
import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'

function StaffDashboard() {
  const navigate = useNavigate()

  const [complaints, setComplaints] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const user = JSON.parse(localStorage.getItem('user') || '{}')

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

  function handleLogout() {
    localStorage.removeItem('access_token')
    localStorage.removeItem('user')
    navigate('/login')
  }

  function formatDate(date) {
    if (!date) return '-'

    return new Date(date).toLocaleString('id-ID', {
      dateStyle: 'medium',
      timeStyle: 'short'
    })
  }

  function getStatusClass(status) {
    if (status === 'diajukan') return 'status-submitted'
    if (status === 'diproses') return 'status-processing'
    if (status === 'selesai') return 'status-completed'
    return ''
  }

  const totalSubmitted = complaints.filter(
    (item) => item.status === 'diajukan'
  ).length

  const totalProcessing = complaints.filter(
    (item) => item.status === 'diproses'
  ).length

  const totalCompleted = complaints.filter(
    (item) => item.status === 'selesai'
  ).length

  return (
    <div className="staff-page">
      <header className="staff-header">
        <div>
          <span className="header-label">HALAMAN PETUGAS</span>
          <h1>Dashboard Petugas</h1>
          <p>Kelola dan pantau seluruh pengaduan mahasiswa.</p>
        </div>

        <div className="staff-profile">
          <div className="profile-avatar">
            {user.name?.charAt(0).toUpperCase() || 'S'}
          </div>

          <div>
            <strong>{user.name || 'Petugas'}</strong>
            <span>Staff</span>
          </div>

          <button onClick={handleLogout}>Keluar</button>
        </div>
      </header>

      <section className="staff-welcome">
        <h2>Selamat datang, {user.name || 'Petugas'}!</h2>
        <p>
          Pantau pengaduan mahasiswa dan tindak lanjuti laporan
          sesuai prosedur yang berlaku.
        </p>
      </section>

      <section className="staff-statistics">
        <article className="staff-stat-card">
          <span>Total Pengaduan</span>
          <strong>{complaints.length}</strong>
        </article>

        <article className="staff-stat-card">
          <span>Diajukan</span>
          <strong>{totalSubmitted}</strong>
        </article>

        <article className="staff-stat-card">
          <span>Diproses</span>
          <strong>{totalProcessing}</strong>
        </article>

        <article className="staff-stat-card">
          <span>Selesai</span>
          <strong>{totalCompleted}</strong>
        </article>
      </section>

      <section className="staff-list-section">
        <div className="staff-list-heading">
          <div>
            <h2>Seluruh Pengaduan</h2>
            <p>Daftar pengaduan yang dikirim oleh mahasiswa.</p>
          </div>
        </div>

        {loading && (
          <div className="complaints-message">
            Memuat seluruh pengaduan...
          </div>
        )}

        {error && (
          <div className="complaints-message complaints-error">
            {error}
          </div>
        )}

        {!loading && !error && complaints.length === 0 && (
          <div className="complaints-empty">
            <h3>Belum ada pengaduan</h3>
            <p>Pengaduan mahasiswa akan muncul di halaman ini.</p>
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
                  Pelapor:{' '}
                  {complaint.is_anonymous
                    ? 'Anonim'
                    : (complaint.student_name || 'Tidak diketahui')}
                </div>

                <div className="complaint-date">
                  Dikirim: {formatDate(complaint.created_at)}
                </div>

                <button
                  className="complaint-detail-button"
                  onClick={() =>
                    navigate(`/staff/complaints/${complaint.id}`)
                  }
                >
                  Periksa Pengaduan
                </button>
              </article>
            ))}
          </div>
        )}
      </section>
    </div>
  )
}

export default StaffDashboard
