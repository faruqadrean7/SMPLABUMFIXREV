import Link from 'next/link';

export default function CbtLoginPage() {
  return (
    <main className="cbt-main">
      <div className="cbt-eyebrow">Portal CBT</div>
      <h1>Masuk Portal CBT</h1>
      <p className="cbt-lead">Login pengelola akan dihubungkan ke autentikasi API inti melalui tiket sesi sekali pakai.</p>
      <div className="cbt-card">
        <p className="cbt-status">Shell siap • autentikasi produksi belum diaktifkan</p>
        <p>Halaman ini sengaja belum menerima kredensial. Endpoint SSO dan kebijakan domain harus disetujui sebelum form login diaktifkan.</p>
      </div>
      <div className="cbt-actions"><Link className="cbt-button secondary" href="/">Kembali</Link></div>
    </main>
  );
}
