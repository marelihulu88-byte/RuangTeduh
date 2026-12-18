import { useEffect, useState, type FormEvent } from "react";
import { getPublicDevelopmentWorks, getDevelopmentDataset } from "./data/repository";
import { loginDevelopmentAccount, registerDevelopmentAccount, type DevelopmentAccount } from "./data/mockAuth";

type LocalDraft = {
  id: string;
  title: string;
  category: string;
  mood: string;
  content: string;
  updatedAt: string;
};

const DRAFT_KEY = "ruangteduh-2-dev-writer-drafts";
const atmospheres = [
  { name: "Golden Afternoon", note: "Hangat seperti cahaya sore", tone: "afternoon" },
  { name: "Purple Sunset", note: "Lembut menjelang senja", tone: "sunset" },
  { name: "Midnight Blue", note: "Tenang di bawah langit malam", tone: "midnight" },
  { name: "Rainy Midnight", note: "Teduh bersama suara hujan", tone: "rain" }
];

function readLocalDrafts(): LocalDraft[] {
  if (!import.meta.env.DEV || typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(DRAFT_KEY);
    const parsed: unknown = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed as LocalDraft[] : [];
  } catch {
    return [];
  }
}

export default function App() {
  const [selectedAtmosphere, setSelectedAtmosphere] = useState("Golden Afternoon");
  const [drafts, setDrafts] = useState<LocalDraft[]>(readLocalDrafts);
  const [title, setTitle] = useState("");
  const [category, setCategory] = useState("Cerita");
  const [mood, setMood] = useState("Golden Afternoon");
  const [body, setBody] = useState("");
  const [saveMessage, setSaveMessage] = useState("Draf tersimpan hanya di perangkat ini");
  const [activeDraftId, setActiveDraftId] = useState<string | null>(null);
  const [account, setAccount] = useState<DevelopmentAccount | null>(null);
  const [authMode, setAuthMode] = useState<"login" | "register">("register");
  const [authOpen, setAuthOpen] = useState(false);
  const [authEmail, setAuthEmail] = useState("");
  const [authPassword, setAuthPassword] = useState("");
  const [penName, setPenName] = useState("");
  const [authMessage, setAuthMessage] = useState("");
  const works = getPublicDevelopmentWorks();
  const { authors } = getDevelopmentDataset();

  useEffect(() => {
    if (!import.meta.env.DEV) return;
    try {
      window.localStorage.setItem(DRAFT_KEY, JSON.stringify(drafts));
    } catch {
      setSaveMessage("Penyimpanan lokal tidak tersedia di browser ini");
    }
  }, [drafts]);

  useEffect(() => {
    if (!title.trim() && !body.trim()) return;
    const timeout = window.setTimeout(() => {
      const now = new Date().toISOString();
      const id = activeDraftId ?? `draft-${Date.now()}`;
      const next: LocalDraft = { id, title, category, mood, content: body, updatedAt: now };
      setDrafts((current) => {
        const existing = current.some((draft) => draft.id === id);
        return existing
          ? current.map((draft) => draft.id === id ? next : draft)
          : [next, ...current];
      });
      if (!activeDraftId) setActiveDraftId(id);
      setSaveMessage("Draf tersimpan di perangkat ini");
    }, 700);
    return () => window.clearTimeout(timeout);
  }, [title, category, mood, body, activeDraftId]);

  const submitAuth = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    try {
      const nextAccount = authMode === "register"
        ? registerDevelopmentAccount({ email: authEmail, password: authPassword, penName })
        : loginDevelopmentAccount(authEmail, authPassword);
      setAccount(nextAccount);
      setAuthPassword("");
      setAuthMessage("");
      setAuthOpen(false);
    } catch (error) {
      setAuthMessage(error instanceof Error ? error.message : "Tidak dapat memproses akun.");
    }
  };

  const signOut = () => {
    setAccount(null);
    setAuthOpen(false);
    setAuthMessage("Kamu telah keluar dari sesi uji coba.");
  };

  const startNewDraft = () => {
    setActiveDraftId(null);
    setTitle("");
    setCategory("Cerita");
    setMood(selectedAtmosphere);
    setBody("");
    setSaveMessage("Draf baru — mulai menulis");
  };

  const openDraft = (draft: LocalDraft) => {
    setActiveDraftId(draft.id);
    setTitle(draft.title);
    setCategory(draft.category);
    setMood(draft.mood);
    setBody(draft.content);
    setSaveMessage("Draf dibuka dari penyimpanan lokal");
  };

  const deleteDraft = (id: string) => {
    setDrafts((current) => current.filter((draft) => draft.id !== id));
    if (activeDraftId === id) startNewDraft();
    setSaveMessage("Draf dihapus dari perangkat ini");
  };

  return (
    <main className="app-shell" data-atmosphere={selectedAtmosphere.toLowerCase().replaceAll(" ", "-")}>
      <header className="topbar">
        <a className="brand" href="/" aria-label="RuangTeduh beranda">
          <span className="brand-mark">rt</span>
          <span>ruangteduh</span>
        </a>
        <div className="header-actions">
          <span className="dev-label">2.0 · DEVELOPMENT</span>
          {account ? (
            <button type="button" className="account-chip" onClick={signOut} title="Keluar dari akun uji coba">
              {account.penName} · Keluar
            </button>
          ) : (
            <button type="button" className="account-chip" onClick={() => { setAuthOpen((open) => !open); setAuthMessage(""); }}>
              Masuk / Daftar
            </button>
          )}
        </div>
      </header>

      {authOpen && !account && (
        <section className="auth-panel" aria-label="Akun anggota uji coba">
          <div className="auth-heading">
            <div>
              <p className="eyebrow">AKUN RUANGTEDUH</p>
              <h2>{authMode === "register" ? "Buat ruang untuk ceritamu." : "Selamat datang kembali."}</h2>
              <p className="auth-caption">Simulasi akun khusus Development — belum terhubung ke server.</p>
            </div>
            <button type="button" className="auth-close" aria-label="Tutup" onClick={() => setAuthOpen(false)}>×</button>
          </div>
          <div className="auth-tabs">
            <button type="button" className={authMode === "register" ? "active" : ""} onClick={() => { setAuthMode("register"); setAuthMessage(""); }}>Daftar</button>
            <button type="button" className={authMode === "login" ? "active" : ""} onClick={() => { setAuthMode("login"); setAuthMessage(""); }}>Masuk</button>
          </div>
          <form className="auth-form" onSubmit={submitAuth}>
            {authMode === "register" && (
              <>
                <label className="field-label" htmlFor="auth-penname">Nama pena</label>
                <input id="auth-penname" className="studio-input" value={penName} onChange={(event) => setPenName(event.target.value)} required minLength={2} maxLength={40} placeholder="Nama yang tampil untuk pembaca" />
              </>
            )}
            <label className="field-label" htmlFor="auth-email">Email</label>
            <input id="auth-email" type="email" autoComplete="email" className="studio-input" value={authEmail} onChange={(event) => setAuthEmail(event.target.value)} required placeholder="nama@email.com" />
            <label className="field-label" htmlFor="auth-password">Kata sandi</label>
            <input id="auth-password" type="password" autoComplete={authMode === "register" ? "new-password" : "current-password"} className="studio-input" value={authPassword} onChange={(event) => setAuthPassword(event.target.value)} required minLength={8} placeholder="Minimal 8 karakter" />
            {authMessage && <p className="auth-error" role="alert">{authMessage}</p>}
            <button type="submit" className="primary-button auth-submit">{authMode === "register" ? "Buat akun uji coba" : "Masuk ke akun uji coba"}</button>
          </form>
          <p className="auth-footnote">Jangan gunakan kata sandi asli. Data akun uji coba hanya berada di memori halaman ini dan hilang saat halaman dimuat ulang.</p>
        </section>
      )}

      <section className="hero">
        <p className="eyebrow">SEBUAH RUANG UNTUK CERITA</p>
        <h1>Setiap cerita<br /><em>layak punya tempat.</em></h1>
        <p className="intro">
          Tempat untuk membaca perlahan, menulis dengan leluasa,
          dan menemukan cerita yang terasa dekat.
        </p>
        <div className="hero-actions">
          <a className="primary-button" href="#studio">Mulai menulis</a>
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

      {account && (
        <section className="member-welcome">
          <div>
            <p className="eyebrow">RUANG ANGGOTA</p>
            <h2>Horas, {account.penName}.</h2>
            <p>Email akun: {account.email} · peran: Anggota</p>
          </div>
          <span className="profile-initial">{account.penName.slice(0, 1).toUpperCase()}</span>
        </section>
      )}

      <section className="studio-section" id="studio" aria-labelledby="studio-title">
        <div className="section-heading">
          <div>
            <p className="eyebrow">RUANG PRIBADI PENULIS</p>
            <h2 id="studio-title">Writer Studio.</h2>
            <p className="section-note">Tuliskan ide tanpa takut kehilangan draf.</p>
            {!account && <p className="studio-disclaimer">Mode tamu: editor masih berupa simulasi lokal. Daftar akun uji coba untuk melihat alur anggota.</p>}
          </div>
          <button type="button" className="primary-button" onClick={startNewDraft}>+ Draf baru</button>
        </div>
        <div className="studio-layout">
          <aside className="draft-sidebar" aria-label="Daftar draf lokal">
            <div className="draft-sidebar-heading">
              <strong>Draf saya</strong><span>{drafts.length}</span>
            </div>
            {drafts.length === 0 && <p className="empty-drafts">Belum ada draf. Mulai tulis ceritamu.</p>}
            {drafts.map((draft) => (
              <div className={`draft-row ${activeDraftId === draft.id ? "active" : ""}`} key={draft.id}>
                <button type="button" className="draft-open" onClick={() => openDraft(draft)}>
                  <strong>{draft.title.trim() || "Tanpa judul"}</strong>
                  <span>{new Date(draft.updatedAt).toLocaleString("id-ID")}</span>
                </button>
                <button type="button" className="draft-delete" aria-label={`Hapus ${draft.title || "draf"}`} onClick={() => deleteDraft(draft.id)}>×</button>
              </div>
            ))}
          </aside>
          <div className="editor-panel">
            <div className="editor-topline">
              <span className="editor-status"><i /> {saveMessage}</span>
              <span className="local-only">PENYIMPANAN LOKAL</span>
            </div>
            <label className="field-label" htmlFor="draft-title">Judul karya</label>
            <input id="draft-title" className="studio-input title-input" value={title} onChange={(event) => setTitle(event.target.value)} placeholder="Beri judul pada ceritamu…" maxLength={120} />
            <div className="field-row">
              <div>
                <label className="field-label" htmlFor="draft-category">Kategori</label>
                <select id="draft-category" className="studio-input" value={category} onChange={(event) => setCategory(event.target.value)}>
                  <option>Cerita</option><option>Puisi</option><option>Refleksi</option><option>Esai</option><option>Pengalaman</option>
                </select>
              </div>
              <div>
                <label className="field-label" htmlFor="draft-mood">Suasana</label>
                <select id="draft-mood" className="studio-input" value={mood} onChange={(event) => setMood(event.target.value)}>
                  {atmospheres.map((item) => <option key={item.name}>{item.name}</option>)}
                </select>
              </div>
            </div>
            <label className="field-label" htmlFor="draft-content">Isi tulisan</label>
            <textarea id="draft-content" className="studio-input editor-textarea" value={body} onChange={(event) => setBody(event.target.value)} placeholder="Mulailah dari satu kalimat kecil…" />
            <div className="editor-footer">
              <span>{body.trim() ? body.trim().split(/\s+/).length : 0} kata</span>
              <span>Draf belum dikirim untuk moderasi</span>
            </div>
          </div>
        </div>
        <p className="studio-disclaimer">Fitur ini masih mode uji coba. Draf tersimpan di browser yang sedang digunakan, bukan di akun atau Spreadsheet.</p>
      </section>

      <footer className="footer">
        <span>RuangTeduh 2.0</span>
        <span>Fondasi pengembangan · belum untuk publik</span>
      </footer>
    </main>
  );
}
