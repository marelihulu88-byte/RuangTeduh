import { useState } from "react";
import { getPublicDevelopmentWorks, getDevelopmentDataset } from "./data/repository";

const atmospheres = [
  { name: "Golden Afternoon", note: "Hangat seperti cahaya sore", tone: "afternoon" },
  { name: "Purple Sunset", note: "Lembut menjelang senja", tone: "sunset" },
  { name: "Midnight Blue", note: "Tenang di bawah langit malam", tone: "midnight" },
  { name: "Rainy Midnight", note: "Teduh bersama suara hujan", tone: "rain" }
];

export default function App() {
  const [selectedAtmosphere, setSelectedAtmosphere] = useState("Golden Afternoon");
  const works = getPublicDevelopmentWorks();
  const { authors } = getDevelopmentDataset();

  return (
    <main className="app-shell" data-atmosphere={selectedAtmosphere.toLowerCase().replaceAll(" ", "-")}>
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
          <a className="primary-button" href="#cerita-pilihan">Jelajahi cerita</a>
          <span className="safe-note">Pratinjau pengembangan · memakai data fiktif</span>
        </div>
      </section>

      <section className="atmosphere-section" aria-labelledby="atmosphere-title">
        <div>
          <p className="eyebrow">PILIH SUASANA</p>
          <h2 id="atmosphere-title">Cerita punya waktunya sendiri.</h2>
          <p className="section-note">Pilih suasana untuk mengubah nuansa ruang baca.</p>
        </div>
        <div className="atmosphere-grid">
          {atmospheres.map((item) => (
            <button
              type="button"
              className={`atmosphere-card ${item.tone} ${selectedAtmosphere === item.name ? "selected" : ""}`}
              key={item.name}
              aria-pressed={selectedAtmosphere === item.name}
              onClick={() => setSelectedAtmosphere(item.name)}
            >
              <span className="card-dot" aria-hidden="true" />
              <h3>{item.name}</h3>
              <p>{item.note}</p>
            </button>
          ))}
        </div>
      </section>

      <section className="stories-section" id="cerita-pilihan" aria-labelledby="stories-title">
        <div className="section-heading">
          <div>
            <p className="eyebrow">JENDELA CERITA</p>
            <h2 id="stories-title">Temukan yang ingin kamu baca.</h2>
          </div>
          <span className="preview-count">{works.length} contoh karya</span>
        </div>
        <div className="story-grid">
          {works.map((work) => {
            const author = authors.find((item) => item.id === work.authorId);
            return (
              <article className="story-card" key={work.id}>
                <p className="story-category">{work.category} · {work.mood}</p>
                <h3>{work.title}</h3>
                <p className="story-summary">{work.summary}</p>
                <p className="story-author">Oleh {author?.penName ?? "Penulis RuangTeduh"}</p>
              </article>
            );
          })}
        </div>
      </section>

      <footer className="footer">
        <span>RuangTeduh 2.0</span>
        <span>Fondasi pengembangan · belum untuk publik</span>
      </footer>
    </main>
  );
}
