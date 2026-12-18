const atmospheres = [
  { name: "Golden Afternoon", note: "Hangat seperti cahaya sore", tone: "afternoon" },
  { name: "Purple Sunset", note: "Lembut menjelang senja", tone: "sunset" },
  { name: "Midnight Blue", note: "Tenang di bawah langit malam", tone: "midnight" },
  { name: "Rainy Midnight", note: "Teduh bersama suara hujan", tone: "rain" }
];

export default function App() {
  return (
    <main className="app-shell">
      <header className="topbar">
        <a className="brand" href="/" aria-label="RuangTeduh beranda">
          <span className="brand-mark">rt</span>
          <span>ruangteduh</span>
        </a>
        <span className="dev-label">2.0 · DEVELOPMENT</span>
      </header>

      <section className="hero">
        <p className="eyebrow">SEBUAH RUANG UNTUK CERITA</p>
        <h1>Setiap cerita<br /><em>layak punya tempat.</em></h1>
        <p className="intro">
          Tempat untuk membaca perlahan, menulis dengan leluasa,
          dan menemukan cerita yang terasa dekat.
        </p>
        <div className="hero-actions">
          <button type="button" className="primary-button" disabled>
            Segera hadir
          </button>
          <span className="safe-note">Ruang pengembangan terpisah · belum terhubung ke data produksi</span>
        </div>
      </section>

      <section className="atmosphere-section" aria-labelledby="atmosphere-title">
        <div>
          <p className="eyebrow">PILIH SUASANA</p>
          <h2 id="atmosphere-title">Cerita punya waktunya sendiri.</h2>
        </div>
        <div className="atmosphere-grid">
          {atmospheres.map((item) => (
            <article className={`atmosphere-card ${item.tone}`} key={item.name}>
              <span className="card-dot" aria-hidden="true" />
              <h3>{item.name}</h3>
              <p>{item.note}</p>
            </article>
          ))}
        </div>
      </section>

      <footer className="footer">
        <span>RuangTeduh 2.0</span>
        <span>Fondasi awal · belum untuk publik</span>
      </footer>
    </main>
  );
}
