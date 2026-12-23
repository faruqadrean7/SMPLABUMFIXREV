import Link from 'next/link';

export default function StudentEntryPage() {
  return (
    <main className="cbt-main">
      <div className="cbt-eyebrow">Gerbang Siswa</div>
      <h1>Masuk Ujian CBT</h1>
      <p className="cbt-lead">Form Nomor Peserta dan Token Pengawas akan dipasang setelah kontrak sesi lintas Web Utama dan Web CBT dikunci.</p>
      <div className="cbt-card">
        <p className="cbt-status">Shell siswa siap</p>
        <p>Gerbang siswa akan memverifikasi Nomor Peserta terhadap akun siswa, lalu memverifikasi token ruang di server sebelum membuka dashboard ujian.</p>
      </div>
      <div className="cbt-actions"><Link className="cbt-button secondary" href="/">Kembali</Link></div>
    </main>
  );
}
