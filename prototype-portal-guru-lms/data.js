// Data fiktif ilustratif untuk Prototipe Portal Guru – LMS SMP Laboratorium UM (SMP Lab Malang)
// Catatan privasi: Tidak menggunakan data pribadi nyata guru/siswa (sesuai AGENTS.md §6.2).

window.GURU_DATA = {
  teacher: {
    name: "Ibu Rina Wulandari, S.Pd.",
    initials: "RW",
    nip: "19890412-0000-2-004",
    nuptk: "4744-0000-0012-0008",
    birthPlaceDate: "Malang, 12 April 1989",
    gender: "Perempuan",
    religion: "Islam",
    address: "Jl. Cendrawasih No. 24, Malang",
    education: "S1 Pendidikan Bahasa Indonesia — Univ. Negeri Malang",
    certification: "Tersertifikasi Pendidik (NRG: 2019-0000-1412)",
    entryYear: "2018/2019",
    teachingLoad: "24 JP / Minggu",
    employmentStatus: "Guru Tetap Yayasan (GTY)",
    status: "Aktif",
    role: "homeroom",
    homeroomClass: "VIII-A",
    subjectsLabel: "Bahasa Indonesia",
    academicYear: "2026/2027",
    semester: "Semester Ganjil",
    email: "rina.wulandari@guru.smplab-um.sch.id",
    phone: "0813-0000-4419",
    lastUpdated: "14 Desember 2026, 08:15 WIB",
    sessions: [
      { id: "gs-1", device: "Chrome di MacBook Air (Meja Guru)", location: "Malang, ID", time: "Aktif sekarang · 07:15 WIB", current: true },
      { id: "gs-2", device: "Chrome di Android (HP Guru)", location: "Malang, ID", time: "Kemarin · 20:10 WIB", current: false }
    ]
  },

  classes: [
    {
      id: "cls-8a",
      name: "VIII-A",
      level: "Kelas VIII (SMP)",
      academicYear: "2026/2027",
      semester: "Ganjil",
      subject: "Bahasa Indonesia",
      studentCount: 30,
      status: "Aktif · Kelas Binaan (Wali Kelas)",
      avgScore: 88.6,
      attendanceRate: 95,
      completionRate: 91
    },
    {
      id: "cls-8b",
      name: "VIII-B",
      level: "Kelas VIII (SMP)",
      academicYear: "2026/2027",
      semester: "Ganjil",
      subject: "Bahasa Indonesia",
      studentCount: 29,
      status: "Aktif · Pengampu Mapel",
      avgScore: 84.2,
      attendanceRate: 92,
      completionRate: 83
    },
    {
      id: "cls-7c",
      name: "VII-C",
      level: "Kelas VII (SMP)",
      academicYear: "2026/2027",
      semester: "Ganjil",
      subject: "Bahasa Indonesia",
      studentCount: 31,
      status: "Aktif · Pengampu Mapel",
      avgScore: 85.9,
      attendanceRate: 94,
      completionRate: 87
    }
  ],

  students: [
    { id: "st-1", nis: "262708014", name: "Ahmad Rasyid", classId: "cls-8a", className: "VIII-A", program: "Reguler · P5", attendance: 92, avgGrade: 88.4, pointsPlus: 45, pointsMinus: 5, risk: "Rendah", riskNote: "Stabil, perlu latihan tambahan Bab 2" },
    { id: "st-2", nis: "262708015", name: "Nadia Putri Kirana", classId: "cls-8a", className: "VIII-A", program: "Reguler · P5", attendance: 98, avgGrade: 92.5, pointsPlus: 60, pointsMinus: 0, risk: "Rendah", riskNote: "Sangat aktif dan tepat waktu" },
    { id: "st-3", nis: "262708016", name: "Fajar Ramadhan", classId: "cls-8a", className: "VIII-A", program: "Tahfidz", attendance: 84, avgGrade: 74.0, pointsPlus: 15, pointsMinus: 15, risk: "Tinggi", riskNote: "2 tugas terlambat & absensi turun 2 pekan terakhir" },
    { id: "st-4", nis: "262708017", name: "Kirana Salsabila", classId: "cls-8a", className: "VIII-A", program: "ICP · Cambridge", attendance: 96, avgGrade: 90.1, pointsPlus: 50, pointsMinus: 0, risk: "Rendah", riskNote: "Konsisten baik" },
    { id: "st-5", nis: "262708041", name: "Bima Pratama", classId: "cls-8b", className: "VIII-B", program: "Reguler · P5", attendance: 87, avgGrade: 77.5, pointsPlus: 20, pointsMinus: 10, risk: "Sedang", riskNote: "Belum mengumpulkan tugas poster persuasif" },
    { id: "st-6", nis: "262707022", name: "Larasati Dewi", classId: "cls-7c", className: "VII-C", program: "Inklusi · PPI", attendance: 95, avgGrade: 86.0, pointsPlus: 35, pointsMinus: 0, risk: "Rendah", riskNote: "Didampingi modul visual adaptif" }
  ],

  scheduleToday: [
    { id: "sch-1", time: "07:00 – 08:20", subject: "Bahasa Indonesia", classId: "cls-8a", className: "VIII-A", room: "Ruang 8A", students: 30, status: "Selesai" },
    { id: "sch-2", time: "08:20 – 09:40", subject: "Bahasa Indonesia", classId: "cls-8b", className: "VIII-B", room: "Ruang 8B", students: 29, status: "Sedang berlangsung" },
    { id: "sch-3", time: "10:00 – 11:20", subject: "Bahasa Indonesia", classId: "cls-7c", className: "VII-C", room: "Ruang 7C", students: 31, status: "Berikutnya" }
  ],

  weeklySchedule: {
    Senin: [
      { time: "07:00–08:20", subject: "Bahasa Indonesia", className: "VIII-A", room: "R. 8A" },
      { time: "08:20–09:40", subject: "Bahasa Indonesia", className: "VIII-B", room: "R. 8B" },
      { time: "10:00–11:20", subject: "Bahasa Indonesia", className: "VII-C", room: "R. 7C" }
    ],
    Selasa: [
      { time: "08:20–09:40", subject: "Bahasa Indonesia", className: "VIII-A", room: "R. 8A" },
      { time: "10:00–11:20", subject: "Pembinaan Wali Kelas", className: "VIII-A", room: "R. 8A" }
    ],
    Rabu: [
      { time: "07:00–08:20", subject: "Bahasa Indonesia", className: "VII-C", room: "R. 7C" },
      { time: "10:00–11:20", subject: "Fasilitator Proyek P5", className: "VIII-A", room: "Aula" }
    ],
    Kamis: [
      { time: "07:00–08:20", subject: "Bahasa Indonesia", className: "VIII-B", room: "R. 8B" },
      { time: "08:20–09:40", subject: "Bahasa Indonesia", className: "VIII-A", room: "R. 8A" }
    ],
    Jumat: [
      { time: "07:00–08:00", subject: "Pembinaan Karakter & Literasi", className: "VIII-A", room: "Lapangan" }
    ]
  },

  subjectsCurriculum: [
    {
      id: "mp-ind8",
      name: "Bahasa Indonesia Kelas VIII",
      classes: ["VIII-A", "VIII-B"],
      cp: "Peserta didik mampu mengevaluasi informasi dan gagasan dari teks laporan hasil observasi, iklan/poster, serta artikel ilmiah populer secara kritis.",
      tp: [
        "Mengidentifikasi struktur & kaidah kebahasaan teks LHO",
        "Merancang slogan dan poster kampanye persuasif yang efektif",
        "Menyunting kalimat objektif dan kata baku dalam karya tulis"
      ],
      planSummary: "16 Pertemuan · 3 Bab Utama · Terhubung Kalender Akademik Semester Ganjil"
    },
    {
      id: "mp-ind7",
      name: "Bahasa Indonesia Kelas VII",
      classes: ["VII-C"],
      cp: "Peserta didik memahami teks deskripsi, puisi rakyat, dan cerita fantasi dengan menyimak, membaca, dan mempresentasikan karya.",
      tp: [
        "Menemukan majas dan citraan pada teks deskripsi lingkungan sekolah",
        "Menulis cerita fantasi dengan alur runtut dan ejaan PUEBI"
      ],
      planSummary: "14 Pertemuan · 2 Bab Utama · Terhubung Kalender Akademik Semester Ganjil"
    }
  ],

  materials: [
    {
      id: "mat-1",
      title: "Struktur & Kaidah Kebahasaan Teks LHO",
      subject: "Bahasa Indonesia Kelas VIII",
      targetClasses: ["VIII-A", "VIII-B"],
      chapter: "Bab 1 – Laporan Hasil Observasi",
      contentType: "PPTX / Slide",
      publishDate: "01 Des 2026",
      status: "Published",
      order: 1,
      description: "Penjelasan definisi umum, deskripsi bagian, dan deskripsi manfaat beserta contoh kalimat objektif.",
      stats: { accessed: 54, completed: 48, notOpened: 5, totalStudents: 59, lastActivity: "14 Des 2026 · 07:45 WIB" }
    },
    {
      id: "mat-2",
      title: "Video Bedah Slogan & Poster Persuasif",
      subject: "Bahasa Indonesia Kelas VIII",
      targetClasses: ["VIII-A", "VIII-B"],
      chapter: "Bab 2 – Iklan, Slogan & Poster",
      contentType: "Video",
      publishDate: "05 Des 2026",
      status: "Published",
      order: 2,
      description: "Video penjelasan guru mengenai pemilihan diksi persuasif dan komposisi visual poster edukatif.",
      stats: { accessed: 49, completed: 41, notOpened: 10, totalStudents: 59, lastActivity: "13 Des 2026 · 19:20 WIB" }
    },
    {
      id: "mat-3",
      title: "Simulasi Interaktif Menyunting Kalimat Efektif",
      subject: "Bahasa Indonesia Kelas VIII",
      targetClasses: ["VIII-A"],
      chapter: "Bab 3 – Artikel Ilmiah Populer",
      contentType: "Materi Interaktif",
      publishDate: "18 Des 2026",
      status: "Draft",
      order: 1,
      description: "Latihan interaktif memperbaiki kalimat tidak efektif menjadi kalimat baku.",
      stats: { accessed: 0, completed: 0, notOpened: 30, totalStudents: 30, lastActivity: "Belum diterbitkan" }
    }
  ],

  // Memastikan FIX-GURU-03 (maxScore dinamis) dan FIX-GURU-04 (tugas 0 submission berstatus Belum Ada Pengumpulan)
  assignments: [
    {
      id: "tgs-g1",
      title: "Proyek Poster Kampanye Sekolah Bebas Plastik",
      subject: "Bahasa Indonesia",
      targetClass: "VIII-A",
      materialTitle: "Video Bedah Slogan & Poster Persuasif",
      startDate: "28 Nov 2026",
      deadline: "16 Des 2026 · 23:59 WIB",
      maxScore: 100,
      weight: "25%",
      formats: ["PDF", "PNG", "Link"],
      maxAttempts: 1,
      allowResubmit: false,
      description: "Siswa merancang poster persuasif bertema lingkungan sekolah bebas plastik lengkap dengan konsep pesan.",
      rubric: [
        { aspect: "Kekuatan pesan & slogan", maxPts: 40 },
        { aspect: "Kaidah bahasa Indonesia", maxPts: 30 },
        { aspect: "Kreativitas visual", maxPts: 30 }
      ],
      submissions: [
        { id: "sub-1", studentName: "Ahmad Rasyid", status: "Dikumpulkan", submittedAt: "09.15 WIB", file: "Poster_Ahmad_VIIIA.png", score: null, comment: "", rubricPicked: {} },
        { id: "sub-2", studentName: "Nadia Putri Kirana", status: "Dinilai", submittedAt: "10.20 WIB", file: "Poster_Nadia_VIIIA.pdf", score: 94, comment: "Visual rapi dan slogan sangat kuat!", rubricPicked: { 0: 38, 1: 28, 2: 28 } },
        { id: "sub-3", studentName: "Fajar Ramadhan", status: "Terlambat", submittedAt: "14.30 WIB", file: "Poster_Fajar.jpg", score: null, comment: "", rubricPicked: {} },
        { id: "sub-4", studentName: "Kirana Salsabila", status: "Belum", submittedAt: "—", file: null, score: null, comment: "", rubricPicked: {} }
      ],
      gradeHistory: [
        { studentName: "Nadia Putri Kirana", oldScore: "—", newScore: 94, changedBy: "Ibu Rina Wulandari", time: "13 Des 2026 · 15:10", reason: "Penilaian rubrik awal", publishStatus: "Dipublikasikan" }
      ]
    },
    {
      id: "tgs-g2",
      title: "Ringkasan Teks LHO Taman Sekolah (Skor Maks 50)",
      subject: "Bahasa Indonesia",
      targetClass: "VIII-B",
      materialTitle: "Struktur & Kaidah Kebahasaan Teks LHO",
      startDate: "10 Des 2026",
      deadline: "18 Des 2026 · 23:59 WIB",
      maxScore: 50,
      weight: "15%",
      formats: ["Jawaban Teks", "PDF"],
      maxAttempts: 2,
      allowResubmit: true,
      description: "Latihan identifikasi 3 bagian struktur LHO. Catatan FIX-GURU-03: skor divalidasi 0–50 sesuai maxScore tugas ini.",
      rubric: [
        { aspect: "Ketepatan struktur teks", maxPts: 30 },
        { aspect: "Ejaan & kalimat efektif", maxPts: 20 }
      ],
      submissions: [
        { id: "sub-5", studentName: "Bima Pratama", status: "Dikumpulkan", submittedAt: "11.05 WIB", file: "Ringkasan_Bima.pdf", score: null, comment: "", rubricPicked: {} }
      ],
      gradeHistory: []
    },
    {
      id: "tgs-g3",
      title: "Analisis Artikel Ilmiah Populer (Tugas Baru)",
      subject: "Bahasa Indonesia",
      targetClass: "VIII-A",
      materialTitle: "Simulasi Interaktif Menyunting Kalimat Efektif",
      startDate: "14 Des 2026",
      deadline: "20 Des 2026 · 23:59 WIB",
      maxScore: 100,
      weight: "20%",
      formats: ["PDF", "DOCX"],
      maxAttempts: 1,
      allowResubmit: false,
      description: "Tugas baru yang belum memiliki pengumpulan siswa (FIX-GURU-04: tidak boleh otomatis berlabel 'Selesai Dinilai').",
      rubric: [
        { aspect: "Ketepatan analisis fakta & opini", maxPts: 60 },
        { aspect: "Tata bahasa", maxPts: 40 }
      ],
      submissions: [],
      gradeHistory: []
    }
  ],

  questionBank: [
    {
      id: "qs-1",
      subject: "Bahasa Indonesia",
      classLevel: "Kelas VIII",
      chapter: "Bab 1 – LHO",
      competency: "CP-LHO-01",
      difficulty: "MOTS",
      type: "Pilihan Ganda",
      ownership: "Pribadi",
      weight: 2,
      usedCount: 3,
      text: "Bagian teks laporan hasil observasi yang berisi gambaran umum objek yang diamati disebut...",
      options: ["Definisi umum", "Deskripsi bagian", "Deskripsi manfaat", "Simpulan"],
      answerKey: "Definisi umum",
      explanation: "Definisi umum berada di paragraf pembuka untuk memperkenalkan objek secara garis besar."
    },
    {
      id: "qs-2",
      subject: "Bahasa Indonesia",
      classLevel: "Kelas VIII",
      chapter: "Bab 2 – Poster",
      competency: "CP-PST-02",
      difficulty: "HOTS",
      type: "Pilihan Ganda Kompleks",
      ownership: "Berbagi Sekolah",
      weight: 4,
      usedCount: 2,
      text: "Manakah dua ciri slogan dan poster edukatif yang efektif bagi lingkungan sekolah?",
      options: ["Menggunakan kalimat singkat dan persuasif", "Memuat data fiktif tanpa sumber", "Didukung kontras warna dan tipografi terbaca", "Berisi paragraf panjang 200 kata"],
      answerKey: "Menggunakan kalimat singkat dan persuasif; Didukung kontras warna dan tipografi terbaca",
      explanation: "Poster yang efektif mengandalkan pesan singkat, persuasif, dan visual yang mudah dibaca."
    },
    {
      id: "qs-3",
      subject: "Bahasa Indonesia",
      classLevel: "Kelas VIII",
      chapter: "Bab 1 – LHO",
      competency: "CP-LHO-02",
      difficulty: "LOTS",
      type: "Benar/Salah",
      ownership: "Berbagi Sekolah",
      weight: 1,
      usedCount: 5,
      text: "Teks laporan hasil observasi harus ditulis berdasarkan fakta pengamatan nyata, bukan imajinasi penulis.",
      options: ["Benar", "Salah"],
      answerKey: "Benar",
      explanation: "Sifat utama teks LHO adalah objektif dan faktual."
    },
    {
      id: "qs-4",
      subject: "Bahasa Indonesia",
      classLevel: "Kelas VIII",
      chapter: "Bab 3 – Artikel Ilmiah",
      competency: "CP-ART-01",
      difficulty: "HOTS",
      type: "Soal Berbasis Stimulus",
      ownership: "Pribadi",
      weight: 5,
      usedCount: 1,
      text: "[Stimulus Kutipan Berita Pengelolaan Sampah Sekolah] Berdasarkan kutipan tersebut, rumuskan 2 kalimat opini yang mendukung program pemilahan sampah!",
      options: [],
      answerKey: "Kunci rubrik: memuat saran logis & kata persuasif (sebaiknya/hendaknya)",
      explanation: "Dinilai manual berdasarkan ketepatan membedakan opini dari fakta pada stimulus."
    }
  ],

  exams: [
    {
      id: "ex-1",
      title: "Ulangan Harian 2: Teks LHO & Poster Persuasif",
      subject: "Bahasa Indonesia",
      targetClass: "VIII-A",
      scheduleWindow: "14 Des 2026 · 07:30 – 15:00 WIB",
      durationMinutes: 40,
      maxAttempts: 1,
      expectedMarks: 20,
      shuffleQuestions: true,
      shuffleOptions: true,
      publishRule: "Setelah esai dikoreksi guru",
      token: "IND8A4",
      questionIds: ["qs-1", "qs-2", "qs-3", "qs-4"],
      status: "Berlangsung",
      liveMonitoring: [
        { studentName: "Nadia Putri Kirana", status: "Selesai", answered: "4/4", timeLeft: "00:00", connection: "Normal", objectiveScore: 7, essayScore: null },
        { studentName: "Ahmad Rasyid", status: "Sedang mengerjakan", answered: "3/4", timeLeft: "14:22", connection: "Normal", objectiveScore: null, essayScore: null },
        { studentName: "Fajar Ramadhan", status: "Kendala koneksi", answered: "2/4", timeLeft: "18:05", connection: "Putus 1x (Autosave aman)", objectiveScore: null, essayScore: null },
        { studentName: "Kirana Salsabila", status: "Belum mulai", answered: "0/4", timeLeft: "40:00", connection: "—", objectiveScore: null, essayScore: null }
      ],
      itemAnalysis: [
        { qId: "qs-1", topic: "Definisi Umum LHO", pctCorrect: 88, difficultyIndex: "0.88 (Mudah)", discrimination: "0.34 (Cukup)" },
        { qId: "qs-2", topic: "Ciri Poster (PG Kompleks)", pctCorrect: 54, difficultyIndex: "0.54 (Sedang)", discrimination: "0.48 (Baik)" },
        { qId: "qs-3", topic: "Fakta LHO (Benar/Salah)", pctCorrect: 94, difficultyIndex: "0.94 (Sangat Mudah)", discrimination: "0.18 (Perlu Revisi)" },
        { qId: "qs-4", topic: "Stimulus Opini (Esai)", pctCorrect: 62, difficultyIndex: "0.62 (Sedang)", discrimination: "0.52 (Sangat Baik)" }
      ]
    }
  ],

  // FIX-GURU-01: Jurnal terintegrasi presensi dengan attendance_summary nyata
  journals: [
    {
      id: "jrn-1",
      date: "14 Des 2026",
      time: "07:00 – 08:20",
      classId: "cls-8a",
      className: "VIII-A",
      subject: "Bahasa Indonesia",
      topic: "Menyunting Kalimat Efektif pada Teks LHO",
      notes: "Siswa berdiskusi kelompok memperbaiki 5 kalimat tidak baku.",
      attendance_summary: { total: 30, hadir: 28, sakit: 1, izin: 1, alpa: 0 },
      studentAbsentees: [
        { name: "Fajar Ramadhan", status: "Izin" },
        { name: "Rizky Mahendra", status: "Sakit" }
      ]
    },
    {
      id: "jrn-2",
      date: "11 Des 2026",
      time: "08:20 – 09:40",
      classId: "cls-8b",
      className: "VIII-B",
      subject: "Bahasa Indonesia",
      topic: "Bedah Slogan dan Poster Edukatif",
      notes: "Sebagian kelompok sudah masuk tahap sketsa akhir.",
      attendance_summary: { total: 29, hadir: 27, sakit: 0, izin: 1, alpa: 1 },
      studentAbsentees: [
        { name: "Bima Pratama", status: "Alpa" },
        { name: "Dina Kartika", status: "Izin" }
      ]
    }
  ],

  // FIX-GURU-07 & FIX-GURU-08: Perizinan siswa dengan attachment nyata + status persisten
  studentPermissions: [
    {
      id: "prm-1",
      studentName: "Fajar Ramadhan",
      className: "VIII-A",
      type: "Izin",
      date: "14 Des 2026",
      reason: "Mendampingi acara keluarga di luar kota (surat orang tua terlampir)",
      attachmentUrl: "Surat_Izin_Fajar_14Des2026.pdf",
      attachmentPreview: "Surat Keterangan Izin Orang Tua — Bpk. Agus (Wali Fajar Ramadhan), tanggal 14 Desember 2026.",
      status: "Menunggu"
    },
    {
      id: "prm-2",
      studentName: "Rizky Mahendra",
      className: "VIII-A",
      type: "Sakit",
      date: "14 Des 2026",
      reason: "Demam sejak semalam (surat keterangan istirahat)",
      attachmentUrl: "Surat_Dokter_Rizky.jpg",
      attachmentPreview: "Foto surat istirahat klinik tanggal 14 Desember 2026.",
      status: "Disetujui"
    }
  ],

  bkReferrals: [
    {
      id: "ref-1",
      studentName: "Fajar Ramadhan",
      className: "VIII-A",
      category: "Kehadiran & Ketepatan Tugas",
      urgency: "Sedang",
      note: "Absensi turun dalam 2 pekan terakhir dan terlambat mengumpulkan poster.",
      status: "Diterima Guru BK"
    }
  ],

  ledgerGrades: [
    { studentName: "Ahmad Rasyid", tugas1: 90, tugas2: 92, uh1: 88, uts: 86, finalScore: 88.8, status: "Dipublikasikan" },
    { studentName: "Nadia Putri Kirana", tugas1: 95, tugas2: 94, uh1: 92, uts: 91, finalScore: 92.8, status: "Dipublikasikan" },
    { studentName: "Fajar Ramadhan", tugas1: 75, tugas2: 72, uh1: 76, uts: 74, finalScore: 74.3, status: "Draft" },
    { studentName: "Kirana Salsabila", tugas1: 92, tugas2: 89, uh1: 90, uts: 90, finalScore: 90.2, status: "Dipublikasikan" }
  ],

  discussions: [
    {
      id: "gd-1",
      className: "VIII-A",
      subject: "Bahasa Indonesia",
      title: "Bolehkah poster P5 memakai bahasa Inggris dan Indonesia sekaligus?",
      student: "Ahmad Rasyid",
      time: "1 jam lalu",
      pinned: true,
      locked: false,
      answeredByTeacher: false,
      body: "Bu Rina, apakah slogan utama boleh dwibahasa selama kaidah bahasa Indonesianya tetap tepat?",
      replies: []
    },
    {
      id: "gd-2",
      className: "VIII-B",
      subject: "Bahasa Indonesia",
      title: "Perbedaan kalimat definisi dan deskripsi di teks LHO",
      student: "Bima Pratama",
      time: "Kemarin",
      pinned: false,
      locked: false,
      answeredByTeacher: true,
      body: "Bu, ciri kata kerja yang menandai kalimat definisi apa saja ya?",
      replies: [
        { author: "Ibu Rina Wulandari, S.Pd.", isOfficial: true, text: "Gunakan kopula seperti adalah, ialah, merupakan, atau yakni." }
      ]
    }
  ],

  announcements: [
    { id: "ga-1", target: "Kelas VIII-A (Wali Kelas)", title: "Pengumpulan Foto Kegiatan Proyek P5", priority: "Normal", validUntil: "18 Des 2026", body: "Ketua kelompok harap memastikan seluruh refleksi anggota sudah dikirim sebelum Jumat." },
    { id: "ga-2", target: "Seluruh Kelas Ampuan", title: "Kisi-kisi PAS Bahasa Indonesia Semester Ganjil", priority: "Penting", validUntil: "22 Des 2026", body: "Pelajari kembali Bab 1–3 di menu Materi Pembelajaran." }
  ],

  staff: {
    myAttendance: [
      { date: "14 Des 2026", checkIn: "06:38 WIB", checkOut: "—", status: "Hadir (Tepat Waktu)" },
      { date: "13 Des 2026", checkIn: "06:42 WIB", checkOut: "15:10 WIB", status: "Hadir" }
    ],
    leaveRequests: [
      { id: "lv-1", type: "Tugas Dinas MGMP", date: "20 Des 2026", status: "Disetujui Kepala Sekolah" }
    ],
    payslips: [
      { month: "November 2026", status: "Terbit", netSummary: "Tersedia untuk diunduh (PDF bertanda tangan)" },
      { month: "Oktober 2026", status: "Terbit", netSummary: "Tersedia untuk diunduh (PDF bertanda tangan)" }
    ],
    // FIX-GURU-11: Facility list valid dari master data (bukan UUID dummy)
    facilities: [
      { id: "fac-lab-bahasa", name: "Lab Bahasa & Multimedia Lt. 2", capacity: 36 },
      { id: "fac-aula", name: "Aula Pertemuan SMP Lab", capacity: 150 },
      { id: "fac-proyektor-1", name: "Proyektor Portabel Unit 03", capacity: 1 }
    ],
    bookings: [
      { id: "bk-1", facilityName: "Lab Bahasa & Multimedia Lt. 2", date: "16 Des 2026 · 08:20–09:40", purpose: "Praktik Menyimak Kelas VIII-A", status: "Dikonfirmasi" }
    ],
    tickets: [
      { id: "tk-1", facilityName: "Ruang 8A", issue: "Kabel HDMI proyektor sering putus", priority: "Sedang", status: "Diproses Staf Sarpras" }
    ]
  },

  notifications: [
    { id: "gn-1", kind: "Tugas", text: "2 submission baru pada Proyek Poster Kampanye (VIII-A) menunggu dinilai.", time: "20 menit lalu", unread: true, target: "tugas" },
    { id: "gn-2", kind: "Perizinan", text: "Fajar Ramadhan (VIII-A) mengajukan izin tidak masuk 14 Des 2026.", time: "45 menit lalu", unread: true, target: "wali-kelas" },
    { id: "gn-3", kind: "Diskusi", text: "Ahmad Rasyid bertanya di forum Bahasa Indonesia VIII-A.", time: "1 jam lalu", unread: true, target: "komunikasi" },
    { id: "gn-4", kind: "CBT", text: "1 siswa terdeteksi kendala koneksi pada Ulangan Harian 2 (autosave aktif).", time: "15 menit lalu", unread: true, target: "ujian" }
  ],

  recentActivities: [
    "Ahmad Rasyid mengumpulkan Proyek Poster Kampanye (09.15 WIB)",
    "Nadia Putri Kirana menyelesaikan Ulangan Harian 2 CBT (4/4 soal)",
    "Ahmad Rasyid mengirim pertanyaan baru di Forum VIII-A",
    "Kurikulum menerbitkan kalender PAS Ganjil 2026/2027"
  ]
};
