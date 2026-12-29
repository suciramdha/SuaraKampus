import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'

function Dashboard() {
  const navigate = useNavigate()
  const user = JSON.parse(localStorage.getItem('user') || '{}')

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

        const data = Array.isArray(result.data)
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

  const statistics = [
    {
      label: 'Total Pengaduan',
      value: complaints.length,
      icon: '▤',
      className: 'total-icon'
    },
    {
      label: 'Diajukan',
      value: complaints.filter(item => item.status === 'diajukan').length,
      icon: '◷',
      className: 'submitted-icon'
    },
    {
      label: 'Diproses',
      value: complaints.filter(item => item.status === 'diproses').length,
      icon: '↻',
      className: 'process-icon'
    },
    {
      label: 'Selesai',
      value: complaints.filter(item => item.status === 'selesai').length,
      icon: '✓',
      className: 'completed-icon'
    }
  ]

  const recentComplaints = complaints.slice(0, 3)

  const menuItems = [
    { icon: '⌂', label: 'Dashboard', path: '/', active: true },
    { icon: '＋', label: 'Buat Pengaduan', path: '/complaints/create' },
    { icon: '▤', label: 'Pengaduan Saya', path: '/complaints' },
    { icon: '◷', label: 'Riwayat Pengaduan', path: '/complaints/history' }
  ]

  return (
    <div className="dashboard-layout">
      <aside className="dashboard-sidebar">
        <div className="sidebar-brand">
          <div className="sidebar-logo">SK</div>
          <div>
            <h2>SuaraKampus</h2>
            <span>Student Care Platform</span>
          </div>
        </div>

        <div className="sidebar-section-title">MENU UTAMA</div>

        <nav className="sidebar-menu">
          {menuItems.map((item) => (
            <button
              key={item.label}
              type="button"
              className={`sidebar-menu-item ${item.active ? 'active' : ''}`}
              onClick={() => navigate(item.path)}
            >
              <span className="menu-icon">{item.icon}</span>
              <span>{item.label}</span>
            </button>
          ))}
        </nav>

        <div className="sidebar-bottom">
          <div className="sidebar-help">
            <div className="help-icon">?</div>
            <div>
              <strong>Butuh bantuan?</strong>
              <p>Sampaikan kendalamu kepada kami.</p>
            </div>
          </div>

          <button className="logout-button" onClick={handleLogout}>
            <span>↪</span> Keluar
          </button>
        </div>
      </aside>

      <main className="dashboard-main">
        <header className="dashboard-header">
          <div>
            <span className="header-label">HALAMAN MAHASISWA</span>
            <h1>Dashboard</h1>
          </div>

          <div className="header-profile">
            <div className="profile-avatar">
              {user.name?.charAt(0).toUpperCase() || 'M'}
            </div>
            <div className="profile-info">
              <strong>{user.name || 'Mahasiswa'}</strong>
              <span>Mahasiswa</span>
            </div>
          </div>
        </header>

        <section className="welcome-banner">
          <div>
            <span className="welcome-tag">SUARAKAN ASPIRASIMU</span>
            <h2>Halo, {user.name || 'Mahasiswa'}!</h2>
            <p>
              Punya kendala atau masukan untuk kampus?
              Sampaikan melalui SuaraKampus.
            </p>
          </div>
          <div className="welcome-illustration">✦</div>
        </section>

        <section className="statistics-section">
          <div className="section-heading">
            <div>
              <h2>Ringkasan Pengaduan</h2>
              <p>Pantau perkembangan pengaduanmu di sini.</p>
            </div>
          </div>

          <div className="statistics-grid">
            {statistics.map((item) => (
              <div className="stat-card" key={item.label}>
                <div className={`stat-icon ${item.className}`}>
                  {item.icon}
                </div>
                <span>{item.label}</span>
                <strong>
                  {loading ? '...' : item.value}
                </strong>
                <small>
                  {loading ? 'Memuat data...' : 'Data pengaduan kamu'}
                </small>
              </div>
            ))}
          </div>
        </section>

        <section className="complaints-section">
          <div className="section-heading">
            <div>
              <h2>Pengaduan Terbaru</h2>
              <p>Daftar pengaduan yang telah kamu sampaikan.</p>
            </div>

            <button
              className="new-complaint-button"
              onClick={() => navigate('/complaints')}
            >
              Lihat Semua
            </button>
          </div>

          {loading && (
            <div className="empty-complaints">
              Memuat data pengaduan...
            </div>
          )}

          {error && (
            <div className="empty-complaints">
              <h3>Gagal mengambil data</h3>
              <p>{error}</p>
            </div>
          )}

          {!loading && !error && recentComplaints.length === 0 && (
            <div className="empty-complaints">
              <div className="empty-icon">▤</div>
              <h3>Belum ada pengaduan</h3>
              <p>
                Kamu belum mengirim pengaduan.
                Silakan buat pengaduan untuk menyampaikan aspirasimu.
              </p>
              <button
                className="new-complaint-button"
                onClick={() => navigate('/complaints/create')}
              >
                Buat Pengaduan
              </button>
            </div>
          )}

          {!loading && !error && recentComplaints.length > 0 && (
            <div className="complaints-card-list">
              {recentComplaints.map((complaint) => (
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

        <footer className="dashboard-footer">
          © 2026 SuaraKampus · Ruang aman untuk aspirasi mahasiswa.
        </footer>
      </main>
    </div>
  )
}

export default Dashboard
