/**
 * Penerjemah kode audit mentah menjadi kalimat Indonesia yang mudah dibaca.
 *
 * Kode audit di database berbentuk campuran: `auth.admin_login` (domain.verb),
 * `TICKET_SLA_CHECK_PROCESSED` (kode proses sistem), dan `update` (verb polos).
 * Semua bentuk itu dipetakan di sini agar UI tidak pernah menampilkan kode mentah.
 */

const ACTION_MAP: Record<string, string> = {
  // Autentikasi
  'auth.admin_login': 'masuk ke panel admin',
  'auth.login': 'masuk',
  'auth.logout': 'keluar',
  'auth.password_changed': 'mengubah kata sandi',
  'auth.password_reset': 'mengatur ulang kata sandi',
  'auth.failed_login': 'gagal masuk',

  // Proses sistem terjadwal
  ticket_sla_check_processed: 'memeriksa SLA tiket',
  reminder_engine_dispatch_all: 'mengirim pengingat terjadwal',
  reminder_engine_dispatched: 'mengirim pengingat',
  queue_after_commit_processed: 'memproses antrean pekerjaan',
  nightly_backup_completed: 'mencadangkan basis data',
  attendance_auto_alpa: 'menandai alpa otomatis',

  // Persetujuan
  'executive.approval.decision': 'memutuskan pengajuan',
  'approval.review': 'meninjau pengajuan',
  'leave_request.decision': 'memutuskan permohonan izin',
  'booking.decision': 'memutuskan peminjaman fasilitas',
  'achievement.verify': 'memverifikasi prestasi',

  // Data induk
  'student.create': 'menambahkan siswa',
  'student.update': 'memperbarui data siswa',
  'student.delete': 'menghapus siswa',
  'teacher.create': 'menambahkan guru',
  'teacher.update': 'memperbarui data guru',
  'class.create': 'menambahkan kelas',
  'class.update': 'memperbarui kelas',

  // Akademik & keuangan
  'grade.update': 'memperbarui nilai',
  'attendance.update': 'memperbarui presensi',
  'invoice.create': 'membuat tagihan',
  'payment.verify': 'memverifikasi pembayaran',

  // Sarpras
  'ticket.create': 'membuat tiket sarpras',
  'ticket.update': 'memperbarui tiket sarpras',
  'asset.update': 'memperbarui aset',
};

const VERB_MAP: Record<string, string> = {
  login: 'masuk',
  logout: 'keluar',
  create: 'menambahkan',
  store: 'menambahkan',
  add: 'menambahkan',
  update: 'memperbarui',
  edit: 'memperbarui',
  delete: 'menghapus',
  destroy: 'menghapus',
  remove: 'menghapus',
  verify: 'memverifikasi',
  validate: 'memvalidasi',
  decision: 'memutuskan',
  approve: 'menyetujui',
  reject: 'menolak',
  export: 'mengekspor',
  import: 'mengimpor',
  restore: 'memulihkan',
  processed: 'memproses',
  process: 'memproses',
  check: 'memeriksa',
  dispatch: 'mengirim',
  send: 'mengirim',
  generate: 'membuat',
  publish: 'menerbitkan',
  archive: 'mengarsipkan',
  reset: 'mereset',
  assign: 'menetapkan',
  activate: 'mengaktifkan',
  deactivate: 'menonaktifkan',
  lock: 'mengunci',
  unlock: 'membuka kunci',
};

const ENTITY_MAP: Record<string, string> = {
  students: 'data siswa',
  student: 'data siswa',
  teachers: 'data guru',
  teacher: 'data guru',
  users: 'pengguna',
  user: 'pengguna',
  classes: 'kelas',
  class: 'kelas',
  class_students: 'anggota kelas',
  attendances: 'presensi',
  attendance: 'presensi',
  staff_attendances: 'presensi staf',
  grades: 'nilai',
  grade_components: 'komponen nilai',
  report_cards: 'e-rapor',
  invoices: 'tagihan',
  payments: 'pembayaran',
  fee_types: 'jenis biaya',
  tickets: 'tiket sarpras',
  assets: 'aset',
  facilities: 'fasilitas',
  bookings: 'peminjaman fasilitas',
  leave_requests: 'permohonan izin',
  achievements: 'prestasi',
  student_points: 'poin kedisiplinan',
  counseling_cases: 'kasus konseling',
  exams: 'ujian',
  questions: 'bank soal',
  exam_sessions: 'sesi ujian',
  journals: 'jurnal mengajar',
  schedules: 'jadwal',
  announcements: 'pengumuman',
  audit_logs: 'log audit',
  ppdb_applicants: 'pendaftar PPDB',
  library_loans: 'peminjaman buku',
  academic_years: 'tahun ajaran',
  semesters: 'semester',
  schools: 'sekolah',
};

const CATEGORY_MAP: Record<string, string> = {
  auth: 'Autentikasi',
  executive: 'Persetujuan',
  approval: 'Persetujuan',
  leave_request: 'Izin',
  booking: 'Sarpras',
  ticket: 'Sarpras',
  asset: 'Sarpras',
  academic: 'Akademik',
  grade: 'Akademik',
  attendance: 'Akademik',
  student: 'Kesiswaan',
  teacher: 'Kepegawaian',
  finance: 'Keuangan',
  invoice: 'Keuangan',
  payment: 'Keuangan',
  cbt: 'CBT',
  ppdb: 'PPDB',
  reminder: 'Pengingat',
  library: 'Perpustakaan',
  cms: 'Konten',
};

/** Apakah aksi ini berasal dari proses otomatis (bukan manusia). */
export function isSystemAction(actorName: string | null | undefined): boolean {
  const name = (actorName ?? '').trim().toLowerCase();
  return name === '' || name === 'sistem' || name === 'system';
}

export function humanizeAction(action: string): string {
  const raw = (action ?? '').trim();
  if (!raw) return 'melakukan aktivitas';

  const direct = ACTION_MAP[raw] ?? ACTION_MAP[raw.toLowerCase()];
  if (direct) return direct;

  const parts = raw.toLowerCase().split(/[._\s]+/).filter(Boolean);
  const tail = parts[parts.length - 1] ?? '';
  if (VERB_MAP[tail]) return VERB_MAP[tail];

  // Kode proses panjang seperti TICKET_SLA_CHECK_PROCESSED: cari verb di dalamnya.
  for (let i = parts.length - 1; i >= 0; i -= 1) {
    if (VERB_MAP[parts[i]]) return VERB_MAP[parts[i]];
  }

  return 'melakukan aktivitas';
}

export function humanizeEntity(entity: string | null | undefined): string {
  const raw = (entity ?? '').trim();
  if (!raw) return '';
  return ENTITY_MAP[raw.toLowerCase()] ?? raw.replace(/_/g, ' ');
}

export function actionCategory(action: string): string {
  const raw = (action ?? '').trim().toLowerCase();
  if (!raw) return 'Umum';

  const head = raw.split(/[._]/)[0];
  if (CATEGORY_MAP[head]) return CATEGORY_MAP[head];

  for (const key of Object.keys(CATEGORY_MAP)) {
    if (raw.includes(key)) return CATEGORY_MAP[key];
  }

  if (raw.includes('sla') || raw.includes('ticket')) return 'Sarpras';
  if (raw.includes('reminder')) return 'Pengingat';

  return 'Umum';
}

/** Kalimat lengkap untuk satu baris aktivitas. */
export function activitySentence(actorName: string, action: string, entity: string | null): string {
  const actor = isSystemAction(actorName) ? 'Sistem' : actorName;
  const verb = humanizeAction(action);
  const object = humanizeEntity(entity);
  return object ? `${actor} ${verb} ${object}` : `${actor} ${verb}`;
}
