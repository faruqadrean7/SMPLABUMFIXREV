export interface NavItem {
  title: string;
  href: string;
  icon: string;
  permission?: string | string[];
  badge?: string;
  children?: NavItem[];
}

export interface NavSection {
  title?: string;
  items: NavItem[];
}

/**
 * Seluruh modul yang diizinkan oleh permission pengguna ditampilkan di sidebar admin.
 */
export function isAdminSidebarItemVisible(_item: NavItem): boolean {
  return true;
}

/**
 * Konfigurasi menu navigasi hierarkis Admin Shell SISTLABUM (15 Modul Ekosistem Sekolah + Pengaturan)
 */
export const ADMIN_NAV_SECTIONS: NavSection[] = [
  {
    items: [
      {
        title: 'Beranda Admin',
        href: '/admin',
        icon: 'LayoutDashboard',
      },
    ],
  },
  {
    title: '01. Tata Usaha',
    items: [
      {
        title: 'Buku Induk',
        href: '/admin/master/students',
        icon: 'BookMarked',
        permission: ['master.student.read', 'master.student.write', 'master.teacher.manage', 'tata_usaha.manage'],
        children: [
          { title: 'Buku Induk Siswa', href: '/admin/master/students', icon: 'Users', permission: ['master.student.read', 'tata_usaha.manage'] },
          { title: 'Buku Induk Pegawai', href: '/admin/master/employees', icon: 'Briefcase', permission: ['master.teacher.manage', 'tata_usaha.manage'] },
          { title: 'Rekonsiliasi Dapodik', href: '/admin/master/dapodik', icon: 'Database', permission: ['master.student.read', 'master.student.write', 'tata_usaha.manage'] },
        ],
      },
      {
        title: 'Pusat Administrasi TU',
        href: '/admin/tata-usaha',
        icon: 'FileText',
        permission: ['tata_usaha.manage', 'master.student.read'],
        children: [
          { title: 'Ringkasan Tata Usaha', href: '/admin/tata-usaha', icon: 'FileText', permission: ['tata_usaha.manage', 'master.student.read'] },
          { title: 'Surat Masuk & Keluar', href: '/admin/modul/tata-usaha/surat-masuk-keluar', icon: 'FileText', permission: ['tata_usaha.manage', 'master.student.read'] },
          { title: 'Arsip Dokumen Digital', href: '/admin/modul/tata-usaha/arsip-digital', icon: 'Database', permission: ['tata_usaha.manage', 'master.student.read'] },
          { title: 'Manajemen Dokumen Sekolah', href: '/admin/modul/tata-usaha/dokumen-sekolah', icon: 'BookMarked', permission: ['tata_usaha.manage', 'master.student.read'] },
          { title: 'Administrasi Siswa', href: '/admin/master/students', icon: 'Users', permission: ['master.student.read', 'tata_usaha.manage'] },
          { title: 'Administrasi Guru & Pegawai', href: '/admin/master/employees', icon: 'Briefcase', permission: ['master.teacher.manage', 'tata_usaha.manage'] },
          { title: 'Pembuatan Surat Keterangan', href: '/admin/modul/tata-usaha/surat-keterangan', icon: 'Printer', permission: ['tata_usaha.manage', 'master.student.read'] },
          { title: 'Template Surat', href: '/admin/tata-usaha/letter-templates', icon: 'FileText', permission: ['tata_usaha.manage', 'executive.approval.manage'] },
          { title: 'Legalisir Dokumen', href: '/admin/modul/tata-usaha/legalisir', icon: 'CheckSquare', permission: ['tata_usaha.manage', 'master.student.read'] },
          { title: 'Agenda Kegiatan Sekolah', href: '/admin/modul/tata-usaha/agenda-kegiatan', icon: 'Calendar', permission: ['tata_usaha.manage', 'master.student.read'] },
          { title: 'Disposisi Surat Kepsek', href: '/admin/modul/tata-usaha/disposisi-surat', icon: 'FileText', permission: ['tata_usaha.manage', 'master.student.read'] },
          { title: 'Formulir & Pengajuan', href: '/admin/modul/tata-usaha/formulir-pengajuan', icon: 'Layers', permission: ['tata_usaha.manage', 'master.student.read'] },
          { title: 'Buku Tamu', href: '/admin/public-relations', icon: 'BookOpenCheck', permission: ['guest.book.read', 'guest.book.manage', 'complaint.read', 'complaint.manage'] },
          { title: 'Inventaris Dokumen Admin', href: '/admin/modul/tata-usaha/inventaris-dokumen', icon: 'FileSpreadsheet', permission: ['tata_usaha.manage', 'master.student.read'] },
        ],
      },
    ],
  },
  {
    title: '02. Kepegawaian',
    items: [
      {
        title: 'Guru & Tenaga Kependidikan',
        href: '/admin/master/teachers',
        icon: 'Briefcase',
        permission: ['master.teacher.manage', 'kepegawaian.manage'],
        children: [
          { title: 'Data Guru', href: '/admin/master/teachers', icon: 'GraduationCap', permission: ['master.teacher.manage', 'kepegawaian.manage'] },
          { title: 'Data Pegawai', href: '/admin/master/employees', icon: 'Users', permission: ['master.teacher.manage', 'kepegawaian.manage'] },
          { title: 'Identitas & Keluarga', href: '/admin/modul/kepegawaian/identitas-keluarga', icon: 'UserCheck', permission: ['master.teacher.manage', 'kepegawaian.manage'] },
          { title: 'Jabatan & Struktur Org', href: '/admin/modul/kepegawaian/jabatan-struktur', icon: 'Layers', permission: ['master.teacher.manage', 'kepegawaian.manage'] },
          { title: 'Status Kepegawaian', href: '/admin/modul/kepegawaian/status-kepegawaian', icon: 'CheckSquare', permission: ['master.teacher.manage', 'kepegawaian.manage'] },
          { title: 'Riwayat Pendidikan', href: '/admin/modul/kepegawaian/riwayat-pendidikan', icon: 'GraduationCap', permission: ['master.teacher.manage', 'kepegawaian.manage'] },
          { title: 'Riwayat Pekerjaan', href: '/admin/modul/kepegawaian/riwayat-pekerjaan', icon: 'Briefcase', permission: ['master.teacher.manage', 'kepegawaian.manage'] },
          { title: 'Kontrak Kerja', href: '/admin/modul/kepegawaian/kontrak-kerja', icon: 'FileText', permission: ['master.teacher.manage', 'kepegawaian.manage'] },
          { title: 'SK Pengangkatan', href: '/admin/modul/kepegawaian/sk-pengangkatan', icon: 'Award', permission: ['master.teacher.manage', 'kepegawaian.manage'] },
          { title: 'Penugasan Guru', href: '/admin/modul/kepegawaian/penugasan-guru', icon: 'BookOpen', permission: ['master.teacher.manage', 'kepegawaian.manage'] },
          { title: 'Beban Kerja Guru', href: '/admin/modul/kepegawaian/beban-kerja', icon: 'BarChart3', permission: ['master.teacher.manage', 'kepegawaian.manage'] },
          { title: 'Jadwal Mengajar', href: '/admin/academic/schedules', icon: 'Clock', permission: ['academic.schedule.manage', 'academic.schedule.read', 'kepegawaian.manage'] },
          { title: 'Cuti & Izin', href: '/admin/academic/leave-requests', icon: 'CalendarDays', permission: ['academic.attendance.read', 'kepegawaian.manage'] },
          { title: 'Penilaian Kinerja', href: '/admin/modul/kepegawaian/penilaian-kinerja', icon: 'TrendingUp', permission: ['master.teacher.manage', 'kepegawaian.manage'] },
          { title: 'Penggajian & Tunjangan', href: '/admin/modul/kepegawaian/penggajian-tunjangan', icon: 'Coins', permission: ['master.teacher.manage', 'kepegawaian.manage'] },
          { title: 'Sertifikasi & Pelatihan', href: '/admin/modul/kepegawaian/sertifikasi-pelatihan', icon: 'Award', permission: ['master.teacher.manage', 'kepegawaian.manage'] },
          { title: 'Pensiun & Pemberhentian', href: '/admin/modul/kepegawaian/pensiun-pemberhentian', icon: 'FileClock', permission: ['master.teacher.manage', 'kepegawaian.manage'] },
        ],
      },
    ],
  },
  {
    title: '03. Kesiswaan',
    items: [
      {
        title: 'Data & Pembinaan Siswa',
        href: '/admin/student-affairs',
        icon: 'ShieldAlert',
        permission: ['student.point.read', 'student.point.write', 'master.student.read', 'master.student.write'],
        children: [
          { title: 'Biodata Siswa', href: '/admin/master/students', icon: 'Users', permission: ['master.student.read', 'student.point.read'] },
          { title: 'Data Orang Tua (Ayah/Ibu/Wali)', href: '/admin/master/guardians', icon: 'UserCheck', permission: ['master.student.read', 'master.student.write', 'student.point.read'] },
          { title: 'Data Keluarga', href: '/admin/modul/kesiswaan/data-keluarga', icon: 'Users', permission: ['master.student.read', 'student.point.read'] },
          { title: 'Alamat & Kontak Darurat', href: '/admin/modul/kesiswaan/alamat-kontak-darurat', icon: 'Bell', permission: ['master.student.read', 'student.point.read'] },
          { title: 'Riwayat Pendidikan', href: '/admin/modul/kesiswaan/riwayat-pendidikan', icon: 'GraduationCap', permission: ['master.student.read', 'student.point.read'] },
          { title: 'Riwayat Kelas', href: '/admin/modul/kesiswaan/riwayat-kelas', icon: 'Layers', permission: ['master.student.read', 'student.point.read'] },
          { title: 'Mutasi Siswa', href: '/admin/modul/kesiswaan/mutasi-siswa', icon: 'FileText', permission: ['master.student.read', 'student.point.read'] },
          { title: 'Kenaikan Kelas', href: '/admin/modul/kesiswaan/kenaikan-kelas', icon: 'TrendingUp', permission: ['master.student.read', 'student.point.read'] },
          { title: 'Kelulusan', href: '/admin/modul/kesiswaan/kelulusan', icon: 'Award', permission: ['master.student.read', 'student.point.read'] },
          { title: 'Ringkasan Kesiswaan', href: '/admin/student-affairs', icon: 'ShieldAlert', permission: ['student.point.read', 'student.point.write'] },
          { title: 'Prestasi Akademik & Nonakademik', href: '/admin/student-affairs/competitions', icon: 'Trophy', permission: ['student.point.read', 'student.point.write'] },
          { title: 'Pelanggaran Siswa', href: '/admin/student-affairs/points', icon: 'AlertCircle', permission: ['student.point.read', 'student.point.write'] },
          { title: 'Beasiswa', href: '/admin/modul/kesiswaan/beasiswa', icon: 'Coins', permission: ['master.student.read', 'student.point.read'] },
          { title: 'Organisasi Siswa', href: '/admin/modul/kesiswaan/organisasi-siswa', icon: 'Compass', permission: ['master.student.read', 'student.point.read'] },
          { title: 'Kartu Pelajar', href: '/admin/modul/kesiswaan/kartu-pelajar', icon: 'CreditCard', permission: ['master.student.read', 'student.point.read'] },
          { title: 'Alumni', href: '/admin/modul/kesiswaan/alumni', icon: 'GraduationCap', permission: ['master.student.read', 'student.point.read'] },
        ],
      },
    ],
  },
  {
    title: '04. Akademik',
    items: [
      {
        title: 'Master Akademik',
        href: '/admin/master',
        icon: 'Database',
        permission: ['master.academic_year.manage', 'master.class.manage', 'master.subject.manage'],
        children: [
          { title: 'Ringkasan Master Data', href: '/admin/master', icon: 'Database', permission: ['master.academic_year.manage', 'master.class.manage', 'master.subject.manage'] },
          { title: 'Manajemen Kurikulum', href: '/admin/modul/akademik/kurikulum', icon: 'BookOpen', permission: ['master.academic_year.manage', 'academic.schedule.read'] },
          { title: 'Tahun Ajaran & Semester', href: '/admin/master/academic-years', icon: 'Calendar', permission: 'master.academic_year.manage' },
          { title: 'Manajemen Kelas', href: '/admin/master/classes', icon: 'Layers', permission: 'master.class.manage' },
          { title: 'Mata Pelajaran', href: '/admin/master/subjects', icon: 'BookOpen', permission: 'master.subject.manage' },
          { title: 'Guru Pengampu', href: '/admin/modul/akademik/guru-pengampu', icon: 'GraduationCap', permission: ['master.subject.manage', 'academic.schedule.read'] },
          { title: 'Wali Kelas', href: '/admin/modul/akademik/wali-kelas', icon: 'UserCheck', permission: ['master.class.manage', 'academic.schedule.read'] },
        ],
      },
      {
        title: 'Kurikulum & Pembelajaran',
        href: '/admin/academic',
        icon: 'CalendarDays',
        permission: ['academic.schedule.manage', 'academic.schedule.read', 'academic.journal.write', 'academic.journal.read'],
        children: [
          { title: 'Ringkasan KBM & Jadwal', href: '/admin/academic', icon: 'CalendarDays', permission: ['academic.schedule.manage', 'academic.schedule.read', 'academic.journal.write', 'academic.journal.read'] },
          { title: 'Jadwal Pelajaran', href: '/admin/academic/schedules', icon: 'Clock', permission: ['academic.schedule.manage', 'academic.schedule.read'] },
          { title: 'Kalender Akademik', href: '/admin/modul/akademik/kalender-akademik', icon: 'Calendar', permission: ['academic.schedule.manage', 'academic.schedule.read'] },
          { title: 'Capaian Pembelajaran', href: '/admin/modul/akademik/capaian-pembelajaran', icon: 'CheckSquare', permission: ['academic.schedule.manage', 'academic.schedule.read'] },
          { title: 'Perangkat Ajar', href: '/admin/academic/teaching-materials', icon: 'Layers', permission: ['academic.schedule.manage', 'academic.schedule.read', 'academic.journal.write', 'academic.journal.read'] },
          { title: 'Modul Ajar', href: '/admin/modul/akademik/modul-ajar', icon: 'BookMarked', permission: ['academic.schedule.manage', 'academic.schedule.read'] },
          { title: 'Jurnal Mengajar Guru', href: '/admin/academic/journals', icon: 'BookMarked', permission: ['academic.journal.write', 'academic.journal.read'] },
        ],
      },
      {
        title: 'Penilaian & Rapor',
        href: '/admin/academic/grades',
        icon: 'Award',
        permission: ['academic.grade.read', 'academic.grade.write', 'academic.report.generate', 'student.point.write', 'academic.journal.write'],
        children: [
          { title: 'Penilaian & Nilai Harian', href: '/admin/academic/grades', icon: 'FileSpreadsheet', permission: ['academic.grade.read', 'academic.grade.write'] },
          { title: 'UTS / UAS / Asesmen', href: '/admin/modul/akademik/uts-uas-asesmen', icon: 'FileQuestion', permission: ['academic.grade.read', 'academic.grade.write'] },
          { title: 'Catatan Karakter Siswa', href: '/admin/academic/character-notes', icon: 'FileText', permission: ['student.point.write', 'academic.journal.write'] },
          { title: 'Progress Report Bulanan', href: '/admin/academic/progress-reports', icon: 'FileText', permission: 'academic.report.generate' },
          { title: 'Rapor Semester', href: '/admin/academic/report-cards', icon: 'Printer', permission: 'academic.report.generate' },
          { title: 'Template Cetak', href: '/admin/academic/report-templates', icon: 'FileText', permission: ['academic.report.manage', 'executive.approval.manage'] },
          { title: 'Kenaikan Kelas', href: '/admin/modul/akademik/kenaikan-kelas', icon: 'TrendingUp', permission: ['academic.grade.read', 'academic.report.generate'] },
          { title: 'Kelulusan', href: '/admin/modul/akademik/kelulusan', icon: 'GraduationCap', permission: ['academic.grade.read', 'academic.report.generate'] },
          { title: 'Bank Soal', href: '/admin/cbt/questions', icon: 'FileQuestion', permission: 'cbt.bank.write' },
        ],
      },
    ],
  },
  {
    title: '05. Keuangan',
    items: [
      {
        title: 'Anggaran & Pembayaran',
        href: '/admin/finance',
        icon: 'CreditCard',
        permission: ['finance.fee.manage', 'finance.invoice.manage', 'finance.payment.verify', 'finance.report.view'],
        children: [
          { title: 'Ringkasan Keuangan', href: '/admin/finance', icon: 'CreditCard', permission: ['finance.fee.manage', 'finance.invoice.manage', 'finance.payment.verify', 'finance.report.view'] },
          { title: 'Data Pembayaran Siswa', href: '/admin/finance/payments', icon: 'CheckSquare', permission: 'finance.payment.verify' },
          { title: 'SPP & Jenis Biaya', href: '/admin/finance/fee-types', icon: 'Coins', permission: 'finance.fee.manage' },
          { title: 'Uang Kegiatan', href: '/admin/modul/keuangan/uang-kegiatan', icon: 'Coins', permission: ['finance.fee.manage', 'finance.report.view'] },
          { title: 'Biaya Pendaftaran', href: '/admin/modul/keuangan/biaya-pendaftaran', icon: 'CreditCard', permission: ['finance.fee.manage', 'finance.report.view'] },
          { title: 'Tagihan Siswa', href: '/admin/finance/invoices', icon: 'FileText', permission: 'finance.invoice.manage' },
          { title: 'Pembayaran Digital (VA)', href: '/admin/finance/settings', icon: 'Settings', permission: 'finance.fee.manage' },
          { title: 'Kas Masuk', href: '/admin/modul/keuangan/kas-masuk', icon: 'TrendingUp', permission: ['finance.report.view', 'finance.payment.verify'] },
          { title: 'Kas Keluar', href: '/admin/modul/keuangan/kas-keluar', icon: 'FileText', permission: ['finance.report.view', 'finance.fee.manage'] },
          { title: 'Anggaran Sekolah', href: '/admin/modul/keuangan/anggaran-sekolah', icon: 'BarChart3', permission: 'finance.report.view' },
          { title: 'RAPBS / RKAS', href: '/admin/modul/keuangan/rapbs-rkas', icon: 'FileSpreadsheet', permission: 'finance.report.view' },
          { title: 'Penggajian', href: '/admin/modul/keuangan/penggajian', icon: 'Coins', permission: 'finance.report.view' },
          { title: 'Honorarium', href: '/admin/modul/keuangan/honorarium', icon: 'Coins', permission: 'finance.report.view' },
          { title: 'Laporan Keuangan', href: '/admin/finance/reports', icon: 'BarChart3', permission: 'finance.report.view' },
          { title: 'Piutang / Tunggakan', href: '/admin/finance/arrears', icon: 'AlertCircle', permission: 'finance.report.view' },
          { title: 'Bukti Pembayaran', href: '/admin/modul/keuangan/bukti-pembayaran', icon: 'Printer', permission: ['finance.payment.verify', 'finance.report.view'] },
          { title: 'Rekonsiliasi Transaksi', href: '/admin/modul/keuangan/rekonsiliasi-transaksi', icon: 'CheckSquare', permission: ['finance.payment.verify', 'finance.report.view'] },
        ],
      },
    ],
  },
  {
    title: '06. Absensi',
    items: [
      {
        title: 'Kehadiran Warga Sekolah',
        href: '/admin/academic/attendance',
        icon: 'UserCheck',
        permission: ['academic.attendance.write', 'academic.attendance.read'],
        children: [
          { title: 'Absensi Siswa', href: '/admin/academic/attendance', icon: 'UserCheck', permission: ['academic.attendance.write', 'academic.attendance.read'] },
          { title: 'Absensi Guru & Pegawai', href: '/admin/academic/staff-attendance', icon: 'Clock', permission: ['academic.attendance.write', 'academic.attendance.read'] },
          { title: 'Absensi Berbasis QR Code', href: '/admin/modul/absensi/qr-code', icon: 'QrCode', permission: ['academic.attendance.write', 'academic.attendance.read'] },
          { title: 'Absensi Fingerprint', href: '/admin/modul/absensi/fingerprint', icon: 'Activity', permission: ['academic.attendance.write', 'academic.attendance.read'] },
          { title: 'Absensi Kegiatan', href: '/admin/modul/absensi/kegiatan', icon: 'CalendarCheck', permission: ['academic.attendance.write', 'academic.attendance.read'] },
          { title: 'Keterlambatan', href: '/admin/modul/absensi/keterlambatan', icon: 'AlertCircle', permission: ['academic.attendance.write', 'academic.attendance.read'] },
          { title: 'Izin dan Sakit', href: '/admin/academic/leave-requests', icon: 'CalendarDays', permission: ['academic.attendance.write', 'academic.attendance.read'] },
          { title: 'Rekap Kehadiran', href: '/admin/modul/absensi/rekap-kehadiran', icon: 'BarChart3', permission: ['academic.attendance.write', 'academic.attendance.read'] },
          { title: 'Notifikasi Orang Tua', href: '/admin/modul/absensi/notifikasi-orang-tua', icon: 'Bell', permission: ['academic.attendance.write', 'academic.attendance.read'] },
        ],
      },
    ],
  },
  {
    title: '07. Sarpras',
    items: [
      {
        title: 'Aset & Fasilitas Sekolah',
        href: '/admin/facilities',
        icon: 'Building2',
        permission: ['facility.booking.manage', 'facility.asset.manage'],
        children: [
          { title: 'Fasilitas & Booking', href: '/admin/facilities', icon: 'Building2', permission: 'facility.booking.manage' },
          { title: 'Inventaris Barang (QR)', href: '/admin/assets', icon: 'QrCode', permission: 'facility.asset.manage' },
          { title: 'Inventaris Ruangan', href: '/admin/modul/sarpras/inventaris-ruangan', icon: 'Layers', permission: ['facility.asset.manage', 'facility.booking.manage'] },
          { title: 'Gedung & Bangunan', href: '/admin/modul/sarpras/gedung-bangunan', icon: 'Building2', permission: ['facility.asset.manage', 'facility.booking.manage'] },
          { title: 'Ruang Kelas', href: '/admin/modul/sarpras/ruang-kelas', icon: 'Layers', permission: ['facility.asset.manage', 'facility.booking.manage'] },
          { title: 'Laboratorium', href: '/admin/modul/sarpras/laboratorium', icon: 'MonitorCheck', permission: ['facility.asset.manage', 'facility.booking.manage'] },
          { title: 'Komputer & Perangkat IT', href: '/admin/modul/sarpras/perangkat-it', icon: 'MonitorCheck', permission: ['facility.asset.manage', 'facility.booking.manage'] },
          { title: 'Meja & Kursi', href: '/admin/modul/sarpras/meja-kursi', icon: 'Layers', permission: ['facility.asset.manage', 'facility.booking.manage'] },
          { title: 'Peralatan Olahraga', href: '/admin/modul/sarpras/peralatan-olahraga', icon: 'Trophy', permission: ['facility.asset.manage', 'facility.booking.manage'] },
          { title: 'Peralatan Kantor', href: '/admin/modul/sarpras/peralatan-kantor', icon: 'Briefcase', permission: ['facility.asset.manage', 'facility.booking.manage'] },
          { title: 'Peminjaman & Pengembalian', href: '/admin/modul/sarpras/peminjaman-pengembalian', icon: 'FileText', permission: ['facility.asset.manage', 'facility.booking.manage'] },
          { title: 'Pemindahan Aset', href: '/admin/modul/sarpras/pemindahan-aset', icon: 'TrendingUp', permission: ['facility.asset.manage', 'facility.booking.manage'] },
          { title: 'Pengadaan Barang', href: '/admin/modul/sarpras/pengadaan-barang', icon: 'Coins', permission: ['facility.asset.manage', 'facility.booking.manage'] },
          { title: 'Perawatan & Perbaikan', href: '/admin/tickets', icon: 'Wrench', permission: ['facility.booking.manage', 'facility.asset.manage'] },
          { title: 'Penghapusan & Penyusutan', href: '/admin/modul/sarpras/penghapusan-penyusutan', icon: 'AlertCircle', permission: ['facility.asset.manage', 'facility.booking.manage'] },
          { title: 'Laporan Kondisi Aset', href: '/admin/modul/sarpras/laporan-kondisi-aset', icon: 'BarChart3', permission: ['facility.asset.manage', 'facility.booking.manage'] },
        ],
      },
    ],
  },
  {
    title: '08. Perpustakaan',
    items: [
      {
        title: 'Buku & Literasi',
        href: '/admin/library',
        icon: 'BookOpen',
        permission: ['facility.asset.manage', 'library.book.manage'],
        children: [
          { title: 'Katalog & Inventaris Buku', href: '/admin/library', icon: 'BookOpen', permission: ['facility.asset.manage', 'library.book.manage'] },
          { title: 'Kategori Buku', href: '/admin/modul/perpustakaan/kategori-buku', icon: 'Layers', permission: ['library.book.manage', 'facility.asset.manage'] },
          { title: 'Data Anggota', href: '/admin/modul/perpustakaan/data-anggota', icon: 'Users', permission: ['library.book.manage', 'facility.asset.manage'] },
          { title: 'Peminjaman & Pengembalian', href: '/admin/modul/perpustakaan/peminjaman-pengembalian', icon: 'BookMarked', permission: ['library.book.manage', 'facility.asset.manage'] },
          { title: 'Denda Keterlambatan', href: '/admin/modul/perpustakaan/denda-keterlambatan', icon: 'Coins', permission: ['library.book.manage', 'facility.asset.manage'] },
          { title: 'Riwayat Peminjaman', href: '/admin/modul/perpustakaan/riwayat-peminjaman', icon: 'FileClock', permission: ['library.book.manage', 'facility.asset.manage'] },
          { title: 'E-Book', href: '/admin/modul/perpustakaan/e-book', icon: 'Globe', permission: ['library.book.manage', 'facility.asset.manage'] },
          { title: 'Laporan Literasi', href: '/admin/modul/perpustakaan/laporan-literasi', icon: 'BarChart3', permission: ['library.book.manage', 'facility.asset.manage'] },
        ],
      },
    ],
  },
  {
    title: '09. BK',
    items: [
      {
        title: 'Bimbingan Konseling',
        href: '/admin/counseling',
        icon: 'HeartHandshake',
        permission: ['counseling.case.read', 'counseling.case.write'],
        children: [
          { title: 'Data & Catatan Konseling', href: '/admin/counseling', icon: 'HeartHandshake', permission: 'counseling.case.read' },
          { title: 'Peringatan Dini (Early Warning)', href: '/admin/counseling/early-warnings', icon: 'ShieldAlert', permission: 'counseling.case.read' },
          { title: 'Penanganan Kasus & Pelanggaran', href: '/admin/modul/bk/penanganan-kasus', icon: 'AlertCircle', permission: 'counseling.case.read' },
          { title: 'Konseling Individu & Kelompok', href: '/admin/modul/bk/konseling-individu-kelompok', icon: 'Users', permission: 'counseling.case.read' },
          { title: 'Evaluasi & Tindak Lanjut', href: '/admin/modul/bk/evaluasi-tindak-lanjut', icon: 'TrendingUp', permission: 'counseling.case.read' },
          { title: 'Komunikasi dengan Orang Tua', href: '/admin/modul/bk/komunikasi-orang-tua', icon: 'Bell', permission: 'counseling.case.read' },
        ],
      },
    ],
  },
  {
    title: '10. SPMB',
    items: [
      {
        title: 'Penerimaan Murid (SPMB)',
        href: '/admin/spmb',
        icon: 'UserPlus',
        permission: ['ppdb.wave.manage', 'ppdb.applicant.read', 'ppdb.applicant.verify'],
        children: [
          { title: 'Ringkasan SPMB', href: '/admin/spmb', icon: 'UserPlus', permission: ['ppdb.wave.manage', 'ppdb.applicant.read', 'ppdb.applicant.verify'] },
          { title: 'Klasifikasi Gelombang & Tahap', href: '/admin/spmb/tahapan', icon: 'Layers', permission: ['ppdb.applicant.read', 'ppdb.applicant.verify', 'ppdb.selection.run', 'ppdb.wave.manage'] },
          { title: '1. Verifikasi Pembayaran', href: '/admin/spmb/pembayaran', icon: 'CreditCard', permission: ['ppdb.applicant.read', 'ppdb.applicant.verify'] },
          { title: '2. Seleksi Ujian & Wawancara', href: '/admin/spmb/seleksi', icon: 'TrendingUp', permission: 'ppdb.selection.run' },
          { title: '3. Verifikasi Daftar Ulang', href: '/admin/spmb/daftar-ulang', icon: 'FileText', permission: ['ppdb.applicant.read', 'ppdb.applicant.verify'] },
          { title: '4. Aktivasi & Master Data', href: '/admin/spmb/aktivasi', icon: 'UserCheck', permission: ['ppdb.applicant.read', 'ppdb.applicant.verify'] },
          { title: '5. Seragam & Perlengkapan', href: '/admin/spmb/seragam', icon: 'CheckSquare', permission: ['ppdb.applicant.read', 'ppdb.applicant.verify', 'ppdb.wave.manage'] },
          { title: 'Timeline, Kuota & Program', href: '/admin/spmb/jadwal', icon: 'CalendarDays', permission: 'ppdb.wave.manage' },
        ],
      },
    ],
  },
  {
    title: '11. Humas',
    items: [
      {
        title: 'Komunikasi & Kemitraan',
        href: '/admin/public-relations',
        icon: 'BookOpenCheck',
        permission: ['guest.book.read', 'guest.book.manage', 'complaint.read', 'complaint.manage', 'cms.site.manage', 'cms.post.manage'],
        children: [
          { title: 'Buku Tamu & Pengaduan', href: '/admin/public-relations', icon: 'BookOpenCheck', permission: ['guest.book.read', 'guest.book.manage', 'complaint.read', 'complaint.manage'] },
          { title: 'Website, Berita & Pengumuman', href: '/admin/cms', icon: 'Globe', permission: ['cms.site.manage', 'cms.post.manage'] },
          { title: 'Manajemen Media Sosial', href: '/admin/modul/humas/media-sosial', icon: 'Globe', permission: ['cms.site.manage', 'cms.post.manage', 'guest.book.read'] },
          { title: 'Informasi & Dokumentasi Kegiatan', href: '/admin/modul/humas/dokumentasi-kegiatan', icon: 'Calendar', permission: ['cms.site.manage', 'cms.post.manage', 'guest.book.read'] },
          { title: 'Komunikasi Orang Tua', href: '/admin/modul/humas/komunikasi-orang-tua', icon: 'Bell', permission: ['guest.book.read', 'cms.post.manage'] },
          { title: 'Mitra & Kerja Sama Industri', href: '/admin/modul/humas/mitra-industri', icon: 'Briefcase', permission: ['guest.book.read', 'cms.site.manage'] },
        ],
      },
      {
        title: 'CMS Portal Sekolah',
        href: '/admin/cms',
        icon: 'Globe',
        permission: ['cms.site.manage', 'cms.post.manage'],
      },
    ],
  },
  {
    title: '12. UKS',
    items: [
      {
        title: 'UKS dan Kesehatan',
        href: '/admin/uks',
        icon: 'HeartPulse',
        permission: 'uks.manage',
        children: [
          { title: 'Ringkasan UKS', href: '/admin/uks', icon: 'HeartPulse', permission: 'uks.manage' },
          { title: 'Data Kesehatan Siswa', href: '/admin/modul/uks/data-kesehatan-siswa', icon: 'Users', permission: 'uks.manage' },
          { title: 'Pemeriksaan Berkala', href: '/admin/modul/uks/pemeriksaan-berkala', icon: 'CheckSquare', permission: 'uks.manage' },
          { title: 'Catatan Kunjungan UKS', href: '/admin/modul/uks/kunjungan-uks', icon: 'FileText', permission: 'uks.manage' },
          { title: 'Catatan Kondisi Darurat', href: '/admin/modul/uks/kondisi-darurat', icon: 'AlertCircle', permission: 'uks.manage' },
          { title: 'Inventaris Obat', href: '/admin/modul/uks/inventaris-obat', icon: 'Layers', permission: 'uks.manage' },
          { title: 'Rujukan Kesehatan', href: '/admin/modul/uks/rujukan-kesehatan', icon: 'ExternalLink', permission: 'uks.manage' },
        ],
      },
    ],
  },
  {
    title: '13. Ekstrakurikuler',
    items: [
      {
        title: 'Pengembangan Minat Bakat',
        href: '/admin/student-affairs/extracurriculars',
        icon: 'Compass',
        permission: ['student.point.write', 'ekstrakurikuler.manage'],
        children: [
          { title: 'Data Ekstrakurikuler', href: '/admin/student-affairs/extracurriculars', icon: 'Compass', permission: ['student.point.write', 'ekstrakurikuler.manage'] },
          { title: 'Pembina & Anggota', href: '/admin/modul/ekstrakurikuler/pembina-anggota', icon: 'Users', permission: ['student.point.write', 'ekstrakurikuler.manage'] },
          { title: 'Jadwal Latihan & Presensi', href: '/admin/modul/ekstrakurikuler/jadwal-presensi', icon: 'CalendarCheck', permission: ['student.point.write', 'ekstrakurikuler.manage'] },
          { title: 'Penilaian, Prestasi & Sertifikat', href: '/admin/modul/ekstrakurikuler/penilaian-sertifikat', icon: 'Award', permission: ['student.point.write', 'ekstrakurikuler.manage'] },
        ],
      },
    ],
  },
  {
    title: '14. Digital Learning',
    items: [
      {
        title: 'LMS, CBT & Pembelajaran',
        href: '/admin/cbt',
        icon: 'MonitorCheck',
        permission: ['cbt.bank.write', 'cbt.exam.manage', 'cbt.proctor.action', 'academic.schedule.read'],
        children: [
          { title: 'Ringkasan Ujian CBT', href: '/admin/cbt', icon: 'MonitorCheck', permission: ['cbt.bank.write', 'cbt.exam.manage', 'cbt.proctor.action'] },
          { title: 'Bank Soal Digital', href: '/admin/cbt/questions', icon: 'FileQuestion', permission: 'cbt.bank.write' },
          { title: 'Jadwal & Ujian Online', href: '/admin/cbt/exams', icon: 'CalendarCheck', permission: 'cbt.exam.manage' },
          { title: 'Live Monitor & Penilaian', href: '/admin/cbt/monitor', icon: 'Activity', permission: ['cbt.exam.manage', 'cbt.proctor.action'] },
          { title: 'Materi Pembelajaran (LMS)', href: '/admin/academic/teaching-materials', icon: 'Layers', permission: ['academic.schedule.manage', 'academic.schedule.read', 'academic.journal.write', 'academic.journal.read'] },
          { title: 'Tugas Online & Pengumpulan', href: '/admin/academic/assignments', icon: 'Award', permission: ['academic.schedule.manage', 'academic.schedule.read', 'academic.journal.write', 'academic.journal.read'] },
          { title: 'Video Pembelajaran', href: '/admin/modul/digital-learning/video-pembelajaran', icon: 'BookOpen', permission: ['cbt.bank.write', 'academic.schedule.read'] },
          { title: 'Portal Siswa, Ortu & Guru', href: '/admin/modul/digital-learning/portal-terpadu', icon: 'Globe', permission: ['cbt.bank.write', 'academic.schedule.read'] },
        ],
      },
    ],
  },
  {
    title: '15. Pelaporan',
    items: [
      {
        title: 'Evaluasi & Laporan Manajemen',
        href: '/admin/reports',
        icon: 'BarChart3',
        permission: ['reports.view', 'executive.dashboard.view', 'dashboard.executive'],
        children: [
          { title: 'Pusat Laporan Terpadu', href: '/admin/reports', icon: 'BarChart3', permission: 'reports.view' },
          { title: 'Dashboard Kepala Sekolah', href: '/admin/executive', icon: 'Activity', permission: ['executive.dashboard.view', 'dashboard.executive'] },
          { title: 'Antrean Persetujuan', href: '/admin/executive/approvals', icon: 'CheckSquare', permission: 'executive.approval.manage' },
          { title: 'Laporan Kesiswaan & Akademik', href: '/admin/modul/pelaporan/kesiswaan-akademik', icon: 'GraduationCap', permission: ['reports.view', 'executive.dashboard.view'] },
          { title: 'Laporan Keuangan & Kepegawaian', href: '/admin/modul/pelaporan/keuangan-kepegawaian', icon: 'Coins', permission: ['reports.view', 'executive.dashboard.view'] },
          { title: 'Laporan Sarpras & Statistik', href: '/admin/modul/pelaporan/sarpras-statistik', icon: 'Building2', permission: ['reports.view', 'executive.dashboard.view'] },
          { title: 'Evaluasi Kinerja & Rekap Modul', href: '/admin/modul/pelaporan/evaluasi-rekap', icon: 'TrendingUp', permission: ['reports.view', 'executive.dashboard.view'] },
          { title: 'Ekspor PDF dan Excel', href: '/admin/modul/pelaporan/ekspor-pdf-excel', icon: 'Printer', permission: ['reports.view', 'executive.dashboard.view'] },
        ],
      },
    ],
  },
  {
    title: '16. Penjaminan Mutu & Akreditasi',
    items: [
      {
        title: 'Mutu & Akreditasi',
        href: '/admin/quality',
        icon: 'ShieldAlert',
        permission: ['quality.manage', 'executive.approval.manage'],
      },
    ],
  },
  {
    title: '17. Perencanaan & Program Sekolah',
    items: [
      {
        title: 'Rencana & Program Kerja',
        href: '/admin/planning',
        icon: 'TrendingUp',
        permission: ['planning.manage', 'keuangan.manage', 'executive.approval.manage'],
      },
    ],
  },
  {
    title: '18. Pusat Layanan Sekolah',
    items: [
      {
        title: 'Helpdesk Lintas Unit',
        href: '/admin/helpdesk',
        icon: 'BookOpenCheck',
        permission: ['helpdesk.manage', 'tata_usaha.manage', 'executive.approval.manage'],
      },
    ],
  },
  {
    title: 'Pengaturan Sistem',
    items: [
      {
        title: 'Kotak Masuk Notifikasi',
        href: '/admin/notifications',
        icon: 'Bell',
      },
      {
        title: 'Hak Akses & Pengguna',
        href: '/admin/settings',
        icon: 'Sliders',
        permission: ['auth.role.manage', 'auth.user.read', 'audit.read'],
        children: [
          { title: 'Ringkasan Pengaturan', href: '/admin/settings', icon: 'Sliders', permission: ['auth.role.manage', 'auth.user.read', 'audit.read'] },
          { title: 'Status Integrasi', href: '/admin/integrations', icon: 'Plug', permission: ['master.student.read', 'auth.role.manage'] },
          { title: 'Akun Pengguna', href: '/admin/settings/users', icon: 'Users', permission: 'auth.user.read' },
          { title: 'Matriks Role & Izin', href: '/admin/settings/roles', icon: 'Key', permission: 'auth.role.manage' },
          { title: 'Audit Log Keamanan', href: '/admin/settings/audit-logs', icon: 'FileClock', permission: 'audit.read' },
        ],
      },
    ],
  },
];

export interface RoutePermissionRule {
  href: string;
  permission?: string | string[];
}

/**
 * Rute admin tambahan di luar hierarki menu utama (misal sub-halaman khusus atau alias)
 */
const ADDITIONAL_ADMIN_ROUTES: RoutePermissionRule[] = [
  { href: '/admin/users', permission: 'auth.user.read' },
  { href: '/admin/counseling/early-warnings', permission: ['counseling.case.read', 'counseling.case.write'] },
  { href: '/admin/facilities/library', permission: ['facility.asset.manage', 'library.book.manage'] },
  { href: '/admin/academic/teaching-materials', permission: ['academic.schedule.manage', 'academic.schedule.read', 'academic.journal.write', 'academic.journal.read'] },
  { href: '/admin/academic/assignments', permission: ['academic.schedule.manage', 'academic.schedule.read', 'academic.journal.write', 'academic.journal.read'] },
  { href: '/admin/academic/leave-requests', permission: ['academic.attendance.write', 'academic.attendance.read', 'academic.schedule.manage', 'academic.schedule.read'] },
  { href: '/admin/academic/staff-attendance', permission: ['academic.attendance.write', 'academic.attendance.read', 'academic.schedule.manage', 'academic.schedule.read', 'master.teacher.manage'] },
  { href: '/admin/academic/character-notes', permission: ['student.point.write', 'academic.journal.write'] },
  { href: '/admin/finance/settings', permission: 'finance.fee.manage' },
  { href: '/admin/modul/tata-usaha', permission: ['tata_usaha.manage', 'master.student.read'] },
  { href: '/admin/modul/kepegawaian', permission: ['master.teacher.manage', 'kepegawaian.manage'] },
  { href: '/admin/modul/kesiswaan', permission: ['student.point.read', 'master.student.read'] },
  { href: '/admin/modul/akademik', permission: ['academic.schedule.read', 'academic.grade.read', 'master.subject.manage'] },
  { href: '/admin/modul/keuangan', permission: ['finance.fee.manage', 'finance.report.view', 'finance.payment.verify'] },
  { href: '/admin/modul/absensi', permission: ['academic.attendance.read', 'academic.attendance.write'] },
  { href: '/admin/modul/sarpras', permission: ['facility.asset.manage', 'facility.booking.manage'] },
  { href: '/admin/modul/perpustakaan', permission: ['library.book.manage', 'facility.asset.manage'] },
  { href: '/admin/modul/bk', permission: ['counseling.case.read', 'counseling.case.write'] },
  { href: '/admin/modul/humas', permission: ['guest.book.read', 'cms.site.manage', 'cms.post.manage'] },
  { href: '/admin/modul/uks', permission: 'uks.manage' },
  { href: '/admin/modul/ekstrakurikuler', permission: ['student.point.write', 'ekstrakurikuler.manage'] },
  { href: '/admin/modul/digital-learning', permission: ['cbt.bank.write', 'cbt.exam.manage', 'academic.schedule.read'] },
  { href: '/admin/modul/pelaporan', permission: ['reports.view', 'executive.dashboard.view', 'dashboard.executive'] },
];

/**
 * Mengkompilasi aturan rute yang diurutkan dari href terpanjang ke terpendek
 * agar rute yang lebih spesifik diprioritaskan sebelum fallback ke rute induk.
 */
function buildAdminRouteRules(): RoutePermissionRule[] {
  const rules: RoutePermissionRule[] = [];

  for (const section of ADMIN_NAV_SECTIONS) {
    for (const item of section.items) {
      rules.push({ href: item.href, permission: item.permission });
      if (item.children) {
        for (const child of item.children) {
          rules.push({ href: child.href, permission: child.permission });
        }
      }
    }
  }

  for (const extra of ADDITIONAL_ADMIN_ROUTES) {
    rules.push(extra);
  }

  // Urutkan rute dari yang terpanjang ke terpendek
  return rules.sort((a, b) => b.href.length - a.href.length);
}

const COMPILED_ADMIN_ROUTE_RULES = buildAdminRouteRules();

/**
 * Mengambil permission yang disyaratkan untuk suatu route admin berdasarkan registri navigasi & rute turunan.
 * Mengembalikan undefined jika rute adalah beranda umum (/admin), notifikasi, atau tidak membatasi izin khusus.
 */
export function getAdminRoutePermission(pathname: string): string | string[] | undefined {
  const normalized = pathname.replace(/\/+$/, '') || '/';

  for (const rule of COMPILED_ADMIN_ROUTE_RULES) {
    if (normalized === rule.href || normalized.startsWith(rule.href + '/')) {
      return rule.permission;
    }
  }

  return undefined;
}
