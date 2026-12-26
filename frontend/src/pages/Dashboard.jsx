
import { useNavigate } from 'react-router-dom'

function Dashboard() {
  const navigate = useNavigate()
  const user = JSON.parse(localStorage.getItem('user') || '{}')

  function handleLogout() {
    localStorage.removeItem('access_token')
    localStorage.removeItem('user')
    navigate('/login')
  }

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
            <div className="stat-card">
              <div className="stat-icon total-icon">▤</div>
              <span>Total Pengaduan</span>
              <strong>—</strong>
              <small>Menunggu integrasi API</small>
            </div>

            <div className="stat-card">
              <div className="stat-icon submitted-icon">◷</div>
              <span>Diajukan</span>
              <strong>—</strong>
              <small>Menunggu integrasi API</small>
            </div>

            <div className="stat-card">
              <div className="stat-icon process-icon">↻</div>
              <span>Diproses</span>
              <strong>—</strong>
              <small>Menunggu integrasi API</small>
            </div>

            <div className="stat-card">
              <div className="stat-icon completed-icon">✓</div>
              <span>Selesai</span>
              <strong>—</strong>
              <small>Menunggu integrasi API</small>
            </div>
          </div>
        </section>

        <section className="complaints-section">
          <div className="section-heading">
            <div>
              <h2>Pengaduan Terbaru</h2>
              <p>Daftar pengaduan yang telah kamu sampaikan.</p>
            </div>
          </div>

          <div className="empty-complaints">
            <div className="empty-icon">▤</div>
            <h3>Data pengaduan belum ditampilkan</h3>
            <p>
              Daftar pengaduan akan muncul setelah dashboard
              terhubung ke Complaint Service.
            </p>
          </div>
        </section>

        <footer className="dashboard-footer">
          © 2026 SuaraKampus · Ruang aman untuk aspirasi mahasiswa.
        </footer>
      </main>
    </div>
  )
}

export default Dashboard
