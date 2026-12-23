import Link from 'next/link';

const roles = [
  ['Siswa', 'Masuk dengan Nomor Peserta dan Token Pengawas.'],
  ['Guru', 'Kelola soal, koreksi esai, dan kirim nilai ke Buku Nilai.'],
  ['Pengawas', 'Pantau ruang, koneksi, progres, dan pelanggaran.'],
  ['Admin CBT', 'Atur jadwal, ruang, peserta, kartu, dan berita acara.'],
];

export default function CbtHomePage() {
  return (
    <div className="cbt-shell">
      <nav className="cbt-nav">
        <Link className="cbt-brand" href="/">SISTLABUM CBT</Link>
        <span className="cbt-nav-note">Portal Ujian Mandiri</span>
      </nav>
      <main className="cbt-main">
        <section className="cbt-hero">
          <div className="cbt-eyebrow">Computer Based Test</div>
          <h1>Satu ruang fokus untuk pelaksanaan ujian.</h1>
          <p className="cbt-lead">Portal CBT ini sedang disiapkan sebagai aplikasi mandiri. Data ujian, peserta, dan nilai tetap berasal dari API inti SISTLABUM.</p>
          <div className="cbt-actions">
            <Link className="cbt-button primary" href="/masuk">Masuk Portal CBT</Link>
            <Link className="cbt-button secondary" href="/siswa/masuk">Masuk Ujian Siswa</Link>
          </div>
        </section>
        <section aria-label="Peran portal CBT" className="cbt-grid">
          {roles.map(([title, description]) => (
            <article className="cbt-card" key={title}>
              <h2>{title}</h2>
              <p>{description}</p>
            </article>
          ))}
        </section>
        <p className="cbt-footer">Shell fase 1 • Operasional ujian aktif setelah kontrak API, domain, dan autentikasi disetujui.</p>
      </main>
    </div>
  );
}
