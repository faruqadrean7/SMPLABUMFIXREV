// Data fiktif ilustratif untuk Prototipe Portal Siswa – LMS SMP Laboratorium UM (SMP Lab Malang)
// Catatan privasi: Tidak menggunakan data pribadi nyata siswa/guru (sesuai AGENTS.md §6.2).

window.LMS_DATA = {
  student: {
    name: "Ahmad Rasyid",
    initials: "AR",
    nis: "262708014",
    nisn: "0128945102",
    birthPlaceDate: "Malang, 14 Mei 2012",
    gender: "Laki-laki",
    religion: "Islam",
    address: "Jl. Melati No. 12, Malang",
    className: "VIII-A",
    gradeLevel: "Kelas VIII (SMP)",
    entryYear: "2025/2026",
    academicYear: "2026/2027",
    semester: "Semester Ganjil",
    status: "Aktif",
    homeroomTeacher: "Ibu Rina Wulandari, S.Pd.",
    fatherName: "Bpk. Hendra Pratama",
    motherName: "Ibu Siti Nurhayati",
    guardianName: "Bpk. Hendra Pratama (Ayah)",
    guardianPhone: "0812-0000-5432",
    guardianAddress: "Jl. Melati No. 12, Malang",
    email: "ahmad.rasyid.26@siswa.smplab-um.sch.id",
    phone: "0812-0000-8814",
    lastUpdated: "14 Desember 2026, 08:30 WIB",
    weeklyGoalPercent: 80,
    streakDays: 6,
    activityPoints: 420,
    attendancePercent: 92,
    program: "reguler",
    sessions: [
      { id: "ses-1", device: "Chrome di Android (HP Siswa)", location: "Malang, ID", time: "Aktif sekarang · 08:30 WIB", current: true },
      { id: "ses-2", device: "Safari di MacBook Sekolah", location: "Lab Komputer 2", time: "Kemarin · 10:15 WIB", current: false },
      { id: "ses-3", device: "Chrome di Windows", location: "Rumah (Malang)", time: "11 Des 2026 · 19:40 WIB", current: false }
    ]
  },

  programs: {
    reguler: {
      code: "reguler",
      label: "Reguler · Proyek P5",
      badge: "P5 Aktif",
      menuTitle: "Proyek P5 & Karya",
      summaryTitle: "Proyek Penguatan Profil Pelajar Pancasila (P5)",
      theme: "Gaya Hidup Berkelanjutan: Bank Sampah Digital Sekolah",
      progress: 75,
      mentor: "Ibu Rina Wulandari, S.Pd.",
      milestones: [
        { title: "Tahap Temukan: Audit Sampah Kelas VIII", status: "Selesai", date: "20 Nov 2026" },
        { title: "Tahap Bayangkan: Desain Poster & Alur Pilah", status: "Selesai", date: "02 Des 2026" },
        { title: "Tahap Lakukan: Uji Coba Pencatatan Mingguan", status: "Berlangsung", date: "16 Des 2026" },
        { title: "Tahap Bagikan: Panen Karya Semester Ganjil", status: "Mendatang", date: "22 Des 2026" }
      ]
    },
    tahfidz: {
      code: "tahfidz",
      label: "Tahfidz · Murojaah & Tasmi",
      badge: "2 Juz",
      menuTitle: "Murojaah & Tasmi",
      summaryTitle: "Program Tahfidz Al-Qur'an SMP Lab Malang",
      theme: "Target Semester Ganjil: Juz 30 & Juz 29 (Surat Al-Mulk – Al-Mursalat)",
      progress: 82,
      mentor: "Ustadz Fauzan Hakim, Lc.",
      milestones: [
        { title: "Setoran Juz 30 (An-Naba' – An-Nas)", status: "Mumtaz (95)", date: "15 Okt 2026" },
        { title: "Setoran Surat Al-Mulk (Ayat 1–30)", status: "Jayyid Jiddan (91)", date: "12 Nov 2026" },
        { title: "Murojaah Surat Al-Qalam & Al-Haqqah", status: "Berlangsung", date: "16 Des 2026" },
        { title: "Ujian Tasmi' Terbuka 1 Juz", status: "Mendatang", date: "21 Des 2026" }
      ]
    },
    icp: {
      code: "icp",
      label: "ICP · Cambridge",
      badge: "Cambridge",
      menuTitle: "Jadwal & Portofolio ICP",
      summaryTitle: "International Class Program (Cambridge Lower Secondary)",
      theme: "Stage 8 Checkpoint Readiness: English, Mathematics & Science",
      progress: 78,
      mentor: "Ms. Clara Wijaya, M.Ed.",
      milestones: [
        { title: "Cambridge Science Lab Report: Photosynthesis Rate", status: "Selesai (89)", date: "18 Nov 2026" },
        { title: "English Checkpoint Writing Portfolio", status: "Selesai (92)", date: "04 Des 2026" },
        { title: "Stage 8 Mathematics Mock Paper 2", status: "Berlangsung", date: "17 Des 2026" },
        { title: "Global Perspectives Collaborative Video", status: "Mendatang", date: "23 Des 2026" }
      ]
    },
    inklusi: {
      code: "inklusi",
      label: "Inklusi · PPI",
      badge: "PPI Aktif",
      menuTitle: "Program Inklusi & PPI",
      summaryTitle: "Program Pembelajaran Individual (PPI) Terpadu",
      theme: "Pendampingan Fokus Numerasi Kontekstual & Literasi Visual",
      progress: 85,
      mentor: "Ibu Nadia Kusuma, S.Psi. (GPK)",
      milestones: [
        { title: "Asesmen Awal & Pemetaan Gaya Belajar Visual", status: "Selesai", date: "05 Okt 2026" },
        { title: "Modul Adaptif Matematika: Pecahan Bergambar", status: "Selesai", date: "24 Nov 2026" },
        { title: "Sesi Pendampingan Fokus & Manajemen Waktu", status: "Berlangsung", date: "15 Des 2026" },
        { title: "Evaluasi Perkembangan Bersama Orang Tua & GPK", status: "Mendatang", date: "22 Des 2026" }
      ]
    }
  },

  subjects: [
    {
      id: "mat",
      name: "Matematika",
      code: "MAT-VIII",
      category: "Wajib",
      jp: "5 JP",
      teacher: "Pak Budi Santoso, S.Pd.",
      className: "VIII-A",
      semester: "Ganjil 2026/2027",
      gradient: "linear-gradient(135deg, #0284c7, #4f46e5)",
      icon: "📐",
      description: "Mempelajari pola bilangan, operasi bilangan bulat dan pecahan, aljabar dasar, serta sistem koordinat untuk pemecahan masalah sehari-hari.",
      lastActivity: "Menonton Video Operasi Bilangan Bulat · 2 jam lalu",
      chapters: [
        {
          id: "mat-b1",
          title: "Bab 1 – Bilangan",
          unlocked: true,
          publishNote: "Terbuka penuh",
          items: [
            { id: "m1", title: "Pengenalan Bilangan Bulat", type: "PDF", meta: "PDF · 12 halaman", downloadable: true, completed: true, locked: false, summary: "Konsep garis bilangan, bilangan positif, negatif, dan nol dalam kehidupan nyata." },
            { id: "m2", title: "Operasi Bilangan Bulat", type: "Video", meta: "Video · 15 menit", downloadable: false, completed: true, locked: false, summary: "Video penjelasan guru tentang penjumlahan, pengurangan, perkalian, dan pembagian bilangan bulat." },
            { id: "m3", title: "Operasi Hitung Campuran", type: "PDF", meta: "PDF · 8 halaman", downloadable: true, completed: false, locked: false, summary: "Aturan urutan operasi (kurung, pangkat, kali/bagi, tambah/kurang) dan latihan bertingkat." },
            { id: "m4", title: "Simulasi Garis Bilangan Interaktif", type: "Interaktif", meta: "HTML Interaktif · 10 menit", downloadable: false, completed: false, locked: false, summary: "Eksperimen visual menggeser titik di garis bilangan secara langsung." },
            { id: "m5", title: "Latihan Bab 1 (Kuis Formatif)", type: "Kuis", meta: "Kuis · 10 soal", downloadable: false, completed: false, locked: false, summary: "Kuis latihan mandiri sebelum evaluasi harian." }
          ]
        },
        {
          id: "mat-b2",
          title: "Bab 2 – Aljabar Dasar",
          unlocked: true,
          publishNote: "Prasyarat: selesaikan Bab 1 atau dibuka 14 Des",
          items: [
            { id: "m6", title: "Slide Pengantar Bentuk Aljabar", type: "Presentasi", meta: "PPT / Google Slides · 18 slide", downloadable: true, completed: false, locked: false, summary: "Mengenal variabel, koefisien, konstanta, dan suku sejenis." },
            { id: "m7", title: "Penyederhanaan Ekspresi Aljabar", type: "PDF", meta: "LKPD · 6 halaman", downloadable: true, completed: false, locked: true, unlockDate: "Dibuka 18 Des 2026", summary: "Lembar kerja terstruktur untuk latihan kelas." }
          ]
        }
      ]
    },
    {
      id: "ipa",
      name: "IPA Terpadu",
      code: "IPA-VIII",
      category: "Wajib",
      jp: "5 JP",
      teacher: "Bu Siti Aminah, M.Pd.",
      className: "VIII-A",
      semester: "Ganjil 2026/2027",
      gradient: "linear-gradient(135deg, #059669, #0d9488)",
      icon: "🔬",
      description: "Eksplorasi sistem gerak manusia, usaha dan pesawat sederhana, struktur sel, serta zat aditif dalam makanan.",
      lastActivity: "Mengunduh Modul Sistem Gerak · Kemarin",
      chapters: [
        {
          id: "ipa-b1",
          title: "Bab 1 – Sel dan Mikroskop",
          unlocked: true,
          publishNote: "Terbuka penuh",
          items: [
            { id: "i1", title: "Struktur Sel Hewan & Tumbuhan", type: "PDF", meta: "PDF · 14 halaman", downloadable: true, completed: true, locked: false, summary: "Perbandingan organel sel hewan dan sel tumbuhan lengkap dengan ilustrasi." },
            { id: "i2", title: "Lab Virtual Penggunaan Mikroskop", type: "Interaktif", meta: "Simulasi HTML · 12 menit", downloadable: false, completed: true, locked: false, summary: "Simulasi memfokuskan preparat dengan perbesaran lensa objektif." },
            { id: "i3", title: "Rekaman Praktikum Pengamatan Bawang Merah", type: "Video", meta: "Video · 11 menit", downloadable: false, completed: false, locked: false, summary: "Video langkah demi langkah pembuatan preparat basah di laboratorium sekolah." }
          ]
        }
      ]
    },
    {
      id: "eng",
      name: "Bahasa Inggris",
      code: "ING-VIII",
      category: "Wajib",
      jp: "4 JP",
      teacher: "Pak Andi Wijaya, S.Pd.",
      className: "VIII-A",
      semester: "Ganjil 2026/2027",
      gradient: "linear-gradient(135deg, #7c3aed, #6366f1)",
      icon: "🗣️",
      description: "Developing everyday communication skills through recount texts, descriptive writing, and interactive listening.",
      lastActivity: "Menyimpan draft tugas Recount Text · Hari ini",
      chapters: [
        {
          id: "eng-b1",
          title: "Unit 1 – Celebrating Independence Day (Recount)",
          unlocked: true,
          publishNote: "Terbuka penuh",
          items: [
            { id: "e1", title: "Past Tense & Time Connectives Guide", type: "PDF", meta: "PDF · 7 halaman", downloadable: true, completed: true, locked: false, summary: "Ringkasan regular/irregular verbs untuk menulis pengalaman masa lalu." },
            { id: "e2", title: "Audio & Transcript: School Carnival Story", type: "Video", meta: "Video + Audio · 8 menit", downloadable: false, completed: false, locked: false, summary: "Latihan menyimak percakapan tentang perlombaan sekolah." }
          ]
        }
      ]
    },
    {
      id: "ind",
      name: "Bahasa Indonesia",
      code: "IND-VIII",
      category: "Wajib",
      jp: "4 JP",
      teacher: "Bu Rina Wulandari, S.Pd.",
      className: "VIII-A",
      semester: "Ganjil 2026/2027",
      gradient: "linear-gradient(135deg, #d97706, #ea580c)",
      icon: "📖",
      description: "Membaca kritis teks laporan hasil observasi, menulis teks iklan/slogan/poster, dan menyusun artikel ilmiah populer.",
      lastActivity: "Membaca Teks LHO Lingkungan Sekolah · 3 hari lalu",
      chapters: [
        {
          id: "ind-b1",
          title: "Bab 1 – Menulis Teks Laporan Hasil Observasi",
          unlocked: true,
          publishNote: "Terbuka penuh",
          items: [
            { id: "bi1", title: "Struktur & Kaidah Kebahasaan Teks LHO", type: "Presentasi", meta: "Slide · 15 halaman", downloadable: true, completed: true, locked: false, summary: "Definisi umum, deskripsi bagian, dan deskripsi manfaat." },
            { id: "bi2", title: "Contoh Teks LHO Taman Sekolah SMP Lab", type: "PDF", meta: "PDF · 5 halaman", downloadable: true, completed: true, locked: false, summary: "Contoh teks terkurasi beserta catatan analisis kalimat objektif." }
          ]
        }
      ]
    },
    {
      id: "ips",
      name: "IPS Terpadu",
      code: "IPS-VIII",
      category: "Wajib",
      jp: "4 JP",
      teacher: "Pak Dimas Prasetyo, S.Pd.",
      className: "VIII-A",
      semester: "Ganjil 2026/2027",
      gradient: "linear-gradient(135deg, #e11d48, #db2777)",
      icon: "🌏",
      description: "Memahami kondisi geografis Indonesia, interaksi sosial, keragaman alam, serta dinamika kependudukan Nusantara.",
      lastActivity: "Membuka Peta Interaktif Persebaran Flora · 4 hari lalu",
      chapters: [
        {
          id: "ips-b1",
          title: "Bab 1 – Kondisi Geografis & Pelestarian Alam",
          unlocked: true,
          publishNote: "Terbuka penuh",
          items: [
            { id: "ips1", title: "Letak Geografis & Sumber Daya Alam", type: "PDF", meta: "PDF · 10 halaman", downloadable: true, completed: true, locked: false, summary: "Analisis potensi maritim, agraris, dan konservasi lingkungan." }
          ]
        }
      ]
    },
    {
      id: "inf",
      name: "Informatika",
      code: "INF-VIII",
      category: "Wajib",
      jp: "2 JP",
      teacher: "Pak Bagus Prakoso, S.Kom.",
      className: "VIII-A",
      semester: "Ganjil 2026/2027",
      gradient: "linear-gradient(135deg, #0ea5e9, #0284c7)",
      icon: "💻",
      description: "Berpikir komputasional, algoritma dasar, keamanan digital bagi remaja, dan kolaborasi dokumen daring.",
      lastActivity: "Menyelesaikan Mini Proyek Flowchart · Kemarin",
      chapters: [
        {
          id: "inf-b1",
          title: "Bab 1 – Berpikir Komputasional & Algoritma",
          unlocked: true,
          publishNote: "Terbuka penuh",
          items: [
            { id: "inf1", title: "Dekomposisi & Pengenalan Pola", type: "Interaktif", meta: "Latihan HTML · 15 menit", downloadable: false, completed: true, locked: false, summary: "Permainan logika menyusun langkah pemecahan masalah." },
            { id: "inf2", title: "Keamanan Akun & Etika Digital Pelajar", type: "PDF", meta: "PDF · 9 halaman", downloadable: true, completed: true, locked: false, summary: "Panduan menjaga privasi data pribadi di internet." }
          ]
        }
      ]
    }
  ],

  assignments: [
    {
      id: "tgs-1",
      title: "LKPD Operasi Hitung Campuran Bilangan Bulat",
      subjectId: "mat",
      subjectName: "Matematika",
      teacher: "Pak Budi Santoso, S.Pd.",
      assignedDate: "10 Des 2026",
      deadline: "15 Des 2026 · 23:59 WIB",
      dueGroup: "Minggu Ini",
      status: "todo",
      statusLabel: "Belum dikerjakan",
      maxScore: 100,
      weight: "15% Nilai Harian",
      allowedMethods: ["file", "photo", "text"],
      defaultMethod: "photo",
      allowResubmit: true,
      learningGoal: "Siswa mampu menyelesaikan soal cerita operasi hitung campuran bilangan bulat secara runtut.",
      description: "Kerjakan 5 soal pada lampiran LKPD di buku tulis atau lembar kerja, tuliskan langkah penyelesaian dengan jelas, lalu unggah foto hasil pekerjaan atau file PDF (maks. 10 MB).",
      attachments: [{ name: "LKPD_Bab1_Operasi_Campuran.pdf", size: "1.2 MB" }],
      rubric: [
        { aspect: "Ketepatan langkah & urutan operasi", weight: "50%" },
        { aspect: "Ketepatan hasil akhir", weight: "30%" },
        { aspect: "Kerapian & keterbacaan tulisan", weight: "20%" }
      ],
      draft: null,
      submissions: []
    },
    {
      id: "tgs-2",
      title: "Recount Text: My Unforgettable School Trip",
      subjectId: "eng",
      subjectName: "Bahasa Inggris",
      teacher: "Pak Andi Wijaya, S.Pd.",
      assignedDate: "09 Des 2026",
      deadline: "16 Des 2026 · 21:00 WIB",
      dueGroup: "Minggu Ini",
      status: "doing",
      statusLabel: "Sedang dikerjakan",
      maxScore: 100,
      weight: "20% Keterampilan Menulis",
      allowedMethods: ["text", "file", "link"],
      defaultMethod: "text",
      allowResubmit: true,
      learningGoal: "Students write a coherent 3-paragraph recount text using simple past tense.",
      description: "Tuliskan teks recount sepanjang 150–200 kata tentang pengalaman kegiatan sekolah/kunjungan belajar. Wajib memuat Orientation, Events, dan Re-orientation.",
      attachments: [{ name: "Rubric_Writing_Recount_VIII.pdf", size: "420 KB" }],
      rubric: [
        { aspect: "Struktur teks (Orientation–Events–Reorientation)", weight: "35%" },
        { aspect: "Penggunaan Past Tense yang tepat", weight: "40%" },
        { aspect: "Kosakata & ejaan", weight: "25%" }
      ],
      draft: {
        method: "text",
        content: "Last month, class VIII-A visited Coban Rondo eco-park for our science observation...",
        savedAt: "14 Des 2026 · 07:45 WIB"
      },
      submissions: []
    },
    {
      id: "tgs-3",
      title: "Laporan Pengamatan Sel Bawang Merah",
      subjectId: "ipa",
      subjectName: "IPA Terpadu",
      teacher: "Bu Siti Aminah, M.Pd.",
      assignedDate: "04 Des 2026",
      deadline: "13 Des 2026 · 23:59 WIB",
      dueGroup: "Sudah Dikumpulkan",
      status: "submitted",
      statusLabel: "Sudah dikumpulkan",
      maxScore: 100,
      weight: "20% Praktikum",
      allowedMethods: ["file", "project"],
      defaultMethod: "file",
      allowResubmit: false,
      learningGoal: "Siswa mampu mendeskripsikan bagian dinding sel, sitoplasma, dan inti sel berdasarkan pengamatan mikroskop.",
      description: "Unggah laporan hasil praktikum dalam format PDF beserta gambar sketsa pengamatan mikroskop.",
      attachments: [{ name: "Format_Laporan_Praktikum_Sel.docx", size: "680 KB" }],
      rubric: [
        { aspect: "Kelengkapan data pengamatan & gambar", weight: "50%" },
        { aspect: "Analisis kesimpulan", weight: "50%" }
      ],
      draft: null,
      submissions: [
        {
          version: "v1",
          receiptId: "SUB-20261213-8841",
          method: "Upload File (PDF)",
          summary: "Laporan_Sel_AhmadRasyid_VIIIA.pdf (2.4 MB)",
          submittedAt: "13 Des 2026 · 19:22 WIB",
          lockedSnapshot: true
        }
      ]
    },
    {
      id: "tgs-4",
      title: "Proyek Poster Kampanye Sekolah Bebas Plastik",
      subjectId: "ind",
      subjectName: "Bahasa Indonesia",
      teacher: "Bu Rina Wulandari, S.Pd.",
      assignedDate: "28 Nov 2026",
      deadline: "08 Des 2026 · 23:59 WIB",
      dueGroup: "Sudah Dinilai",
      status: "graded",
      statusLabel: "Sudah dinilai",
      score: 92,
      feedback: "Slogan sangat persuasif, tata letak bersih, dan ajakan sesuai kaidah poster edukatif! Pertahankan kualitas referensimu.",
      maxScore: 100,
      weight: "25% Proyek Semester",
      allowedMethods: ["project", "file", "link"],
      defaultMethod: "project",
      allowResubmit: false,
      learningGoal: "Siswa mampu merancang poster persuasif dengan bahasa efektif dan visual komunikatif.",
      description: "Kumpulkan file poster (PNG/PDF) sekaligus tautan desain dan deskripsi singkat pesan kampanye.",
      attachments: [{ name: "Panduan_Poster_Persuasif.pdf", size: "950 KB" }],
      rubric: [
        { aspect: "Kekuatan pesan & slogan", weight: "40%" },
        { aspect: "Kaidah bahasa Indonesia", weight: "30%" },
        { aspect: "Kreativitas visual", weight: "30%" }
      ],
      draft: null,
      submissions: [
        {
          version: "v1",
          receiptId: "SUB-20261207-4190",
          method: "Proyek Multi-file",
          summary: "Poster_BebasPlastik_VIIIA.png + Konsep_Kampanye.pdf",
          submittedAt: "07 Des 2026 · 16:08 WIB",
          lockedSnapshot: true
        }
      ]
    },
    {
      id: "tgs-5",
      title: "Peta Persebaran Flora & Fauna Indonesia",
      subjectId: "ips",
      subjectName: "IPS Terpadu",
      teacher: "Pak Dimas Prasetyo, S.Pd.",
      assignedDate: "01 Des 2026",
      deadline: "12 Des 2026 · 20:00 WIB",
      dueGroup: "Terlambat",
      status: "late",
      statusLabel: "Terlambat",
      maxScore: 100,
      weight: "15% Tugas Mandiri",
      allowedMethods: ["file", "photo", "link"],
      defaultMethod: "link",
      allowResubmit: true,
      learningGoal: "Siswa mampu memetakan garis Wallace dan Weber beserta contoh fauna endemiknya.",
      description: "Lengkapi tabel perbandingan wilayah Asiatis, Peralihan, dan Australis. Pengumpulan melewati tenggat tetap dicatat dengan penanda terlambat.",
      attachments: [{ name: "Peta_Kosong_Indonesia.pdf", size: "1.1 MB" }],
      rubric: [
        { aspect: "Ketepatan batas wilayah", weight: "50%" },
        { aspect: "Kelengkapan contoh flora/fauna", weight: "50%" }
      ],
      draft: null,
      submissions: []
    },
    {
      id: "tgs-6",
      title: "Kuis Mini Flowchart Algoritma Harian",
      subjectId: "inf",
      subjectName: "Informatika",
      teacher: "Pak Bagus Prakoso, S.Kom.",
      assignedDate: "11 Des 2026",
      deadline: "18 Des 2026 · 23:59 WIB",
      dueGroup: "Minggu Ini",
      status: "todo",
      statusLabel: "Belum dikerjakan",
      maxScore: 100,
      weight: "10% Latihan",
      allowedMethods: ["quiz", "file"],
      defaultMethod: "quiz",
      allowResubmit: true,
      learningGoal: "Siswa mengenali simbol terminal, proses, dan percabangan pada diagram alir.",
      description: "Jawab pertanyaan pilihan ganda langsung di halaman ini atau unggah gambar flowchart buatanmu.",
      attachments: [],
      rubric: [
        { aspect: "Ketepatan simbol flowchart", weight: "100%" }
      ],
      draft: null,
      submissions: []
    }
  ],

  exams: [
    {
      id: "cbt-1",
      title: "Ulangan Harian 2: Bilangan & Aljabar Awal",
      type: "Ulangan harian",
      subjectName: "Matematika",
      teacher: "Pak Budi Santoso, S.Pd.",
      questionCount: 8,
      durationMinutes: 25,
      window: "14 Des 2026 · 08:00 – 21:00 WIB",
      maxAttempts: 1,
      attemptsUsed: 0,
      requireToken: true,
      sampleToken: "LAB8A2",
      status: "Tersedia",
      rules: [
        "Timer dikelola langsung oleh server; halaman yang dimuat ulang tetap melanjutkan sisa waktu.",
        "Jawaban tersimpan otomatis setiap perpindahan soal dan setiap 15 detik.",
        "Soal dan urutan pilihan ganda diacak per siswa.",
        "Setelah batas percobaan habis atau waktu selesai, ujian otomatis terkirim."
      ]
    },
    {
      id: "cbt-2",
      title: "Kuis Latihan Bab 1: Sel & Mikroskop",
      type: "Kuis latihan",
      subjectName: "IPA Terpadu",
      teacher: "Bu Siti Aminah, M.Pd.",
      questionCount: 10,
      durationMinutes: 15,
      window: "10–20 Des 2026",
      maxAttempts: 3,
      attemptsUsed: 1,
      requireToken: false,
      status: "Selesai (Nilai: 88)",
      lastScore: 88,
      rules: ["Kuis latihan dapat diulang maksimal 3 kali. Pembahasan muncul setelah submit."]
    },
    {
      id: "cbt-3",
      title: "Penilaian Akhir Semester (PAS) Bahasa Inggris",
      type: "Penilaian akhir semester",
      subjectName: "Bahasa Inggris",
      teacher: "Pak Andi Wijaya, S.Pd.",
      questionCount: 30,
      durationMinutes: 60,
      window: "18 Des 2026 · 09:30 – 10:30 WIB",
      maxAttempts: 1,
      attemptsUsed: 0,
      requireToken: true,
      sampleToken: "DIBUKA SAAT JADWAL",
      status: "Terjadwal",
      rules: ["Ujian akan aktif sesuai jadwal sekolah. Token dibagikan pengawas ruang."]
    }
  ],

  cbtQuestions: [
    {
      id: "q1",
      type: "pg",
      typeLabel: "Pilihan Ganda",
      prompt: "Suhu di dalam lemari pendingin mula-mula −4°C. Setelah listrik padam selama beberapa jam, suhunya naik 9°C. Berapakah suhu di dalam lemari pendingin sekarang?",
      options: ["−13°C", "−5°C", "5°C", "13°C"],
      correct: 2,
      explanation: "−4 + 9 = +5°C."
    },
    {
      id: "q2",
      type: "pg_kompleks",
      typeLabel: "Pilihan Ganda Kompleks (>1 jawaban)",
      prompt: "Pilih SEMUA pernyataan yang bernilai benar tentang bilangan bulat di bawah ini:",
      options: [
        "−12 lebih kecil daripada −5",
        "Hasil perkalian dua bilangan negatif adalah bilangan negatif",
        "0 merupakan bilangan bulat netral (bukan positif dan bukan negatif)",
        "15 − (−4) sama dengan 11"
      ],
      correct: [0, 2],
      explanation: "Pada garis bilangan, −12 di kiri −5 (benar), dan 0 netral (benar). Negatif × negatif = positif, dan 15 − (−4) = 19."
    },
    {
      id: "q3",
      type: "benar_salah",
      typeLabel: "Benar / Salah",
      prompt: "Pernyataan: Dalam operasi hitung campuran tanpa tanda kurung, operasi perkalian dan pembagian harus dikerjakan lebih dahulu daripada penjumlahan dan pengurangan.",
      options: ["Benar", "Salah"],
      correct: 0,
      explanation: "Sesuai aturan prioritas operasi hitung (kabata-kur), perkalian/pembagian lebih tinggi tingkatannya daripada penjumlahan/pengurangan."
    },
    {
      id: "q4",
      type: "isian",
      typeLabel: "Isian Singkat",
      prompt: "Hitunglah hasil dari: 24 + (−6) × 3 = ...",
      placeholder: "Ketik angka saja, misal: 6",
      correctText: "6",
      explanation: "(−6) × 3 = −18, lalu 24 + (−18) = 6."
    },
    {
      id: "q5",
      type: "menjodohkan",
      typeLabel: "Menjodohkan",
      prompt: "Pasangkan setiap istilah pada bentuk aljabar 5x − 7 dengan deskripsinya:",
      pairs: [
        { left: "Angka 5 pada 5x", choices: ["Koefisien", "Variabel", "Konstanta"], correct: "Koefisien" },
        { left: "Huruf x", choices: ["Koefisien", "Variabel", "Konstanta"], correct: "Variabel" },
        { left: "Angka −7", choices: ["Koefisien", "Variabel", "Konstanta"], correct: "Konstanta" }
      ],
      explanation: "5 adalah koefisien, x adalah variabel, dan −7 adalah konstanta."
    },
    {
      id: "q6",
      type: "gambar",
      typeLabel: "Soal Gambar",
      prompt: "Perhatikan ilustrasi garis bilangan berikut. Operasi penjumlahan yang ditunjukkan oleh panah dari 0 ke −3 lalu bergeser +7 satuan ke kanan adalah:",
      hasDiagram: true,
      options: ["−3 + 7 = 4", "−3 + (−7) = −10", "3 + 7 = 10", "7 − (−3) = 10"],
      correct: 0,
      explanation: "Dimulai dari 0 ke −3, kemudian bergeser 7 langkah ke kanan berhenti di angka 4."
    },
    {
      id: "q7",
      type: "esai",
      typeLabel: "Esai (Dinilai Guru)",
      prompt: "Seekor burung terbang pada ketinggian 18 meter di atas permukaan laut, tepat di atas seekor ikan yang berenang 6 meter di bawah permukaan laut. Jelaskan cara menghitung jarak vertikal keduanya!",
      placeholder: "Tulis langkah perhitungan dan jawabanmu...",
      explanation: "Soal esai akan dikoreksi oleh guru sebelum nilai akhir diterbitkan."
    },
    {
      id: "q8",
      type: "upload",
      typeLabel: "Upload Jawaban / Coretan",
      prompt: "Opsional/Latihan: Unggah foto coretan langkah penyelesaian soal aljabar (atau pilih file contoh di simulator ini).",
      explanation: "Mendukung tipe soal upload foto/dokumen seperti pada rancangan CBT bab 6.B."
    }
  ],

  scheduleToday: [
    { time: "07:00 – 08:20", subject: "Matematika", teacher: "Pak Budi Santoso", room: "Ruang 8A", status: "Selesai" },
    { time: "08:20 – 09:40", subject: "IPA Terpadu", teacher: "Bu Siti Aminah", room: "Lab IPA 1", status: "Sedang berlangsung" },
    { time: "10:00 – 11:20", subject: "Bahasa Indonesia", teacher: "Bu Rina Wulandari", room: "Ruang 8A", status: "Berikutnya" },
    { time: "11:20 – 12:40", subject: "Bahasa Inggris", teacher: "Pak Andi Wijaya", room: "Ruang 8A · +Tautan Kelas Virtual", status: "Terjadwal" }
  ],

  weeklyTimetable: {
    Senin: [
      { time: "07:00–08:20", title: "Matematika", room: "R.8A", teacher: "Pak Budi", color: "#e0f2fe", text: "#0369a1" },
      { time: "08:20–09:40", title: "IPA Terpadu", room: "Lab IPA", teacher: "Bu Siti", color: "#d1fae5", text: "#065f46" },
      { time: "10:00–11:20", title: "Bahasa Indonesia", room: "R.8A", teacher: "Bu Rina", color: "#fef3c7", text: "#92400e" },
      { time: "11:20–12:40", title: "Bahasa Inggris", room: "R.8A", teacher: "Pak Andi", color: "#ede9fe", text: "#5b21b6" }
    ],
    Selasa: [
      { time: "07:00–08:20", title: "IPS Terpadu", room: "R.8A", teacher: "Pak Dimas", color: "#ffe4e6", text: "#9f1239" },
      { time: "08:20–09:40", title: "Informatika", room: "Lab Kom", teacher: "Pak Bagus", color: "#e0f2fe", text: "#0369a1" },
      { time: "10:00–11:20", title: "Matematika", room: "R.8A", teacher: "Pak Budi", color: "#e0f2fe", text: "#0369a1" }
    ],
    Rabu: [
      { time: "07:00–08:20", title: "Bahasa Inggris", room: "R.8A", teacher: "Pak Andi", color: "#ede9fe", text: "#5b21b6" },
      { time: "08:20–09:40", title: "IPA Praktikum", room: "Lab IPA", teacher: "Bu Siti", color: "#d1fae5", text: "#065f46" },
      { time: "10:00–11:20", title: "Proyek P5 / Program Khusus", room: "Aula", teacher: "Tim Fasilitator", color: "#f1f5f9", text: "#334155" }
    ],
    Kamis: [
      { time: "07:00–08:20", title: "Bahasa Indonesia", room: "R.8A", teacher: "Bu Rina", color: "#fef3c7", text: "#92400e" },
      { time: "08:20–09:40", title: "Matematika", room: "R.8A", teacher: "Pak Budi", color: "#e0f2fe", text: "#0369a1" },
      { time: "15:00–16:30", title: "Ekskul Robotik", room: "Lab Kom", teacher: "Pak Bagus", color: "#dcfce7", text: "#166534" }
    ],
    Jumat: [
      { time: "07:00–08:00", title: "Pembinaan Karakter & Literasi", room: "Lapangan", teacher: "Wali Kelas", color: "#fef3c7", text: "#92400e" },
      { time: "08:00–09:20", title: "IPS Terpadu", room: "R.8A", teacher: "Pak Dimas", color: "#ffe4e6", text: "#9f1239" },
      { time: "09:40–11:00", title: "Informatika", room: "Lab Kom", teacher: "Pak Bagus", color: "#e0f2fe", text: "#0369a1" }
    ]
  },

  calendarEvents: [
    { day: 12, title: "Deadline IPS Peta Flora", category: "Tugas", color: "#ffe4e6", text: "#be123c", detail: "Pengumpulan Peta Persebaran Flora & Fauna Indonesia pukul 20:00 WIB." },
    { day: 14, title: "UH Matematika Bab 1 (CBT)", category: "Ujian", color: "#ede9fe", text: "#6d28d9", detail: "Ulangan Harian 2 Matematika via CBT. Durasi 25 menit." },
    { day: 15, title: "Deadline LKPD Matematika", category: "Tugas", color: "#fef3c7", text: "#b45309", detail: "Batas akhir unggah LKPD Operasi Hitung Campuran pukul 23:59 WIB." },
    { day: 16, title: "Deadline Recount Text", category: "Tugas", color: "#e0f2fe", text: "#0369a1", detail: "Bahasa Inggris: Recount Text maksimal pukul 21:00 WIB." },
    { day: 17, title: "Praktikum IPA Lab", category: "Praktik", color: "#d1fae5", text: "#047857", detail: "Praktikum Uji Bahan Makanan di Laboratorium IPA 1." },
    { day: 18, title: "PAS Bahasa Inggris", category: "Ujian", color: "#ede9fe", text: "#6d28d9", detail: "Penilaian Akhir Semester Bahasa Inggris pukul 09:30 WIB." },
    { day: 19, title: "Ekskul Robotik", category: "Ekskul", color: "#dcfce7", text: "#166534", detail: "Persiapan Lomba Line Follower tingkat kota." },
    { day: 22, title: "Panen Karya P5", category: "Kegiatan", color: "#f0f9ff", text: "#0369a1", detail: "Pameran karya siswa kelas VII–IX di Aula SMP Lab Malang." },
    { day: 25, title: "Libur Hari Raya", category: "Libur", color: "#f1f5f9", text: "#64748b", detail: "Hari libur nasional – tidak ada kegiatan KBM." }
  ],

  grades: {
    overallAvg: 88.4,
    completionRate: 86,
    onTimeRate: 89,
    monthlyTrend: [
      { month: "Agu", score: 82 },
      { month: "Sep", score: 84 },
      { month: "Okt", score: 86 },
      { month: "Nov", score: 87 },
      { month: "Des", score: 89 }
    ],
    bySubject: [
      {
        subjectId: "mat",
        subject: "Matematika",
        teacher: "Pak Budi Santoso",
        published: true,
        finalScore: 87,
        components: [
          { name: "Tugas 1 (Garis Bilangan)", kind: "Tugas", weight: "15%", score: 85, status: "Dipublikasikan" },
          { name: "Tugas 2 (Operasi Bulat)", kind: "Tugas", weight: "15%", score: 90, status: "Dipublikasikan" },
          { name: "Kuis 1", kind: "Kuis", weight: "15%", score: 80, status: "Dipublikasikan" },
          { name: "Ulangan Harian 1", kind: "Ujian", weight: "30%", score: 88, status: "Dipublikasikan" },
          { name: "Praktik Alat Peraga", kind: "Praktik", weight: "25%", score: 92, status: "Dipublikasikan" }
        ],
        recommendation: "Kamu sudah sangat baik pada materi Bilangan Bulat. Cobalah mengulang materi Operasi Hitung Campuran sebelum UH 2 agar makin mantap!"
      },
      {
        subjectId: "ipa",
        subject: "IPA Terpadu",
        teacher: "Bu Siti Aminah",
        published: true,
        finalScore: 89,
        components: [
          { name: "Kuis Sel & Mikroskop", kind: "Kuis", weight: "20%", score: 88, status: "Dipublikasikan" },
          { name: "Praktikum Preparat", kind: "Praktik", weight: "30%", score: 91, status: "Dipublikasikan" },
          { name: "Laporan Pengamatan", kind: "Tugas", weight: "20%", score: null, status: "Menunggu Validasi Guru" }
        ],
        recommendation: "Ketelitian pengamatan praktikum mikroskopmu meningkat. Pertahankan ketepatan waktu pengumpulan laporan."
      },
      {
        subjectId: "ind",
        subject: "Bahasa Indonesia",
        teacher: "Bu Rina Wulandari",
        published: true,
        finalScore: 91,
        components: [
          { name: "Tugas Teks LHO", kind: "Tugas", weight: "30%", score: 90, status: "Dipublikasikan" },
          { name: "Proyek Poster Bebas Plastik", kind: "Proyek", weight: "40%", score: 92, status: "Dipublikasikan" },
          { name: "Ulangan Harian 1", kind: "Ujian", weight: "30%", score: 90, status: "Dipublikasikan" }
        ],
        recommendation: "Kemampuan menulis persuasif dan struktur kalimat sudah sangat baik."
      },
      {
        subjectId: "eng",
        subject: "Bahasa Inggris",
        teacher: "Pak Andi Wijaya",
        published: true,
        finalScore: 86,
        components: [
          { name: "Listening Quiz", kind: "Kuis", weight: "25%", score: 84, status: "Dipublikasikan" },
          { name: "Speaking Practice", kind: "Praktik", weight: "35%", score: 88, status: "Dipublikasikan" }
        ],
        recommendation: "Latih penggunaan irregular verbs pada Simple Past Tense untuk meningkatkan nilai menulis."
      }
    ]
  },

  discussions: [
    {
      id: "disc-1",
      subjectId: "mat",
      subjectName: "Matematika · Bab 1 Bilangan",
      title: "Cara menghitung operasi campuran jika ada tanda minus berdekatan?",
      author: "Ahmad Rasyid (VIII-A)",
      time: "14 Des 2026 · 07:10 WIB",
      pinned: true,
      locked: false,
      unread: 1,
      body: "Pak Budi, bagaimana cara paling mudah menghitung soal seperti 12 − (−5) × 2 agar tidak tertukar tandanya?",
      replies: [
        {
          id: "rep-1",
          author: "Pak Budi Santoso, S.Pd.",
          role: "Guru Mapel",
          isOfficial: true,
          time: "14 Des 2026 · 07:28 WIB",
          text: "Pertanyaan bagus! Perhatikan urutan operasi terlebih dahulu: kerjakan (−5) × 2 = −10. Setelah itu baru 12 − (−10) = 12 + 10 = 22. Ingat aturan tanda positif dan negatif ya.",
          attachment: "Ringkasan_Aturan_Tanda.png"
        },
        {
          id: "rep-2",
          author: "Nadia Putri (VIII-A)",
          role: "Siswa",
          isOfficial: false,
          time: "14 Des 2026 · 07:35 WIB",
          text: "Terima kasih Pak, sekarang jadi lebih jelas kalau perkalian dikurung dulu."
        }
      ]
    },
    {
      id: "disc-2",
      subjectId: "ipa",
      subjectName: "IPA Terpadu · Bab 1 Sel",
      title: "Apakah sel tumbuhan selalu memiliki kloroplas di semua bagian?",
      author: "Fajar Ramadhan (VIII-A)",
      time: "12 Des 2026 · 15:20 WIB",
      pinned: false,
      locked: true,
      unread: 0,
      body: "Bu Siti, saat mengamati sel bawang merah kemarin, saya tidak melihat warna hijau kloroplas. Mengapa demikian?",
      replies: [
        {
          id: "rep-3",
          author: "Bu Siti Aminah, M.Pd.",
          role: "Guru Mapel",
          isOfficial: true,
          time: "12 Des 2026 · 16:05 WIB",
          text: "Tepat sekali! Umbi lapis bawang merah berada di dalam tanah dan tidak melakukan fotosintesis, sehingga selnya tidak mengandung kloroplas. Topik ini Ibu kunci sebagai catatan belajar bersama."
        }
      ]
    }
  ],

  privateMessages: [
    {
      id: "msg-1",
      recipient: "Ibu Rina Wulandari, S.Pd. (Wali Kelas VIII-A)",
      subject: "Konfirmasi jadwal pengumpulan karya P5",
      unread: true,
      messages: [
        { from: "student", time: "Kemarin · 16:10", text: "Selamat sore Bu Rina, apakah kelompok 3 sudah boleh mengunggah poster digital P5 hari ini?" },
        { from: "teacher", time: "Kemarin · 16:42", text: "Selamat sore Ahmad. Boleh sekali, silakan unggah melalui menu Tugas atau Proyek P5 sebelum Jumat ya." }
      ]
    },
    {
      id: "msg-2",
      recipient: "Ibu Nadia Kusuma, S.Psi. (Guru BK)",
      subject: "Konsultasi strategi fokus belajar menjelang PAS",
      unread: false,
      messages: [
        { from: "teacher", time: "10 Des · 13:15", text: "Halo Ahmad, jadwal sesi konseling belajar mandiri disetujui untuk Selasa pukul 10:00 di Ruang BK ya." }
      ]
    }
  ],

  announcements: [
    {
      id: "ann-1",
      title: "Jadwal Penilaian Akhir Semester (PAS) Ganjil 2026/2027",
      category: "Akademik",
      publisher: "Kurikulum Sekolah",
      date: "13 Des 2026",
      validUntil: "23 Des 2026",
      priority: "Penting",
      read: false,
      attachment: "Edaran_Jadwal_PAS_Ganjil_2026.pdf",
      body: "Pelaksanaan PAS Ganjil dilaksanakan pada 18–22 Desember 2026 berbasis CBT. Pastikan perangkat dalam kondisi baterai penuh dan kartu peserta sudah diunduh di menu Dokumen Saya."
    },
    {
      id: "ann-2",
      title: "Persiapan Panen Karya P5 & Pentas Literasi",
      category: "Kegiatan",
      publisher: "Panitia Kegiatan",
      date: "12 Des 2026",
      validUntil: "22 Des 2026",
      priority: "Normal",
      read: false,
      attachment: null,
      body: "Seluruh kelas VII–IX dimohon menyiapkan display hasil proyek di aula paling lambat tanggal 21 Desember pukul 14:00 WIB."
    },
    {
      id: "ann-3",
      title: "Perubahan Ruang Praktikum IPA Kelas VIII-A",
      category: "Mata pelajaran",
      publisher: "Bu Siti Aminah (Guru IPA)",
      date: "11 Des 2026",
      validUntil: "17 Des 2026",
      priority: "Normal",
      read: true,
      attachment: null,
      body: "Untuk pertemuan Kamis mendatang, pembelajaran IPA VIII-A langsung menuju Lab IPA 1 membawa jas lab."
    },
    {
      id: "ann-4",
      title: "Lomba Kebersihan & Taman Kelas Antar-Rombel",
      category: "Kesiswaan",
      publisher: "Bagian Kesiswaan",
      date: "09 Des 2026",
      validUntil: "20 Des 2026",
      priority: "Normal",
      read: true,
      attachment: null,
      body: "Penilaian kebersihan ruang kelas dilakukan setiap hari Jumat. Kelas terbaik mendapatkan poin prestasi kolektif."
    },
    {
      id: "ann-5",
      title: "Pembagian Rapor Semester Ganjil Bersama Orang Tua",
      category: "Sekolah",
      publisher: "Admin Sekolah",
      date: "08 Des 2026",
      validUntil: "30 Des 2026",
      priority: "Penting",
      read: true,
      attachment: null,
      body: "Pengambilan rapor dilaksanakan pada 24 Desember 2026 pukul 08:00–11:00 WIB. E-Rapor ber-QR juga dapat diunduh setelah divalidasi wali kelas."
    },
    {
      id: "ann-6",
      title: "Pengumpulan Foto Kegiatan Kelompok VIII-A",
      category: "Kelas",
      publisher: "Wali Kelas VIII-A",
      date: "07 Des 2026",
      validUntil: "18 Des 2026",
      priority: "Normal",
      read: true,
      attachment: null,
      body: "Ketua kelompok harap memastikan seluruh anggota sudah menulis refleksi pada menu Pembelajaran."
    }
  ],

  attendance: {
    summary: { hadir: 88, sakit: 3, izin: 2, alpa: 0, terlambat: 3, totalHari: 96, persentase: 92 },
    decemberCalendar: [
      { day: 1, status: "H" }, { day: 2, status: "H" }, { day: 3, status: "H" }, { day: 4, status: "T" }, { day: 5, status: "H" }, { day: 6, status: "L" }, { day: 7, status: "L" },
      { day: 8, status: "H" }, { day: 9, status: "S" }, { day: 10, status: "H" }, { day: 11, status: "H" }, { day: 12, status: "I" }, { day: 13, status: "L" }, { day: 14, status: "H" },
      { day: 15, status: "L" }, { day: 16, status: "L" }, { day: 17, status: "L" }, { day: 18, status: "L" }, { day: 19, status: "L" }, { day: 20, status: "L" }, { day: 21, status: "L" }
    ],
    dailyLogs: [
      { date: "14 Des 2026", status: "Hadir", checkIn: "06:48 WIB", subject: "Semua Mapel", note: "Tepat waktu (Gerbang Utama)" },
      { date: "12 Des 2026", status: "Izin", checkIn: "-", subject: "Semua Mapel", note: "Izin lomba sains kota (Disetujui Wali Kelas)" },
      { date: "09 Des 2026", status: "Sakit", checkIn: "-", subject: "Semua Mapel", note: "Surat keterangan orang tua terverifikasi" },
      { date: "04 Des 2026", status: "Terlambat", checkIn: "07:09 WIB", subject: "Matematika (Jam 1)", note: "Terlambat 9 menit" }
    ],
    permissionRequests: [
      { id: "izin-1", type: "Izin Lomba", date: "12 Des 2026", reason: "Mengikuti Olimpiade Sains Tingkat Kota", status: "Disetujui" },
      { id: "izin-2", type: "Sakit", date: "09 Des 2026", reason: "Demam ringan (surat orang tua)", status: "Disetujui" }
    ]
  },

  kesiswaan: {
    achievementPoints: 45,
    violationPoints: 5,
    records: [
      { date: "12 Des 2026", kind: "Prestasi", title: "Finalis Olimpiade Sains Kota Malang", points: "+25" },
      { date: "25 Nov 2026", kind: "Prestasi", title: "Petugas Upacara Hari Guru Nasional", points: "+10" },
      { date: "10 Nov 2026", kind: "Prestasi", title: "Juara 2 Kebersihan Kelas Bulan November", points: "+10" },
      { date: "04 Des 2026", kind: "Catatan Tatib", title: "Terlambat hadir > 5 menit di gerbang", points: "-5" }
    ],
    extracurriculars: [
      { name: "Robotik & Coding", schedule: "Kamis · 15:00 WIB", coach: "Pak Bagus Prakoso", predicate: "Sangat Baik (A)" },
      { name: "Palang Merah Remaja (PMR)", schedule: "Sabtu · 08:30 WIB", coach: "Bu Siti Aminah", predicate: "Baik (B)" }
    ],
    counselingRequests: [
      { id: "bk-1", topic: "Manajemen waktu belajar & persiapan PAS", counselor: "Ibu Nadia Kusuma, S.Psi.", date: "15 Des 2026 · 10:00 WIB", status: "Terjadwal (Privat)" }
    ],
    billingNote: "Status Administrasi: Terdaftar Aktif (Bebas Tanggungan Ujian). Catatan sistem: Operasional modul keuangan/pembayaran online berstatus Menunggu Keputusan Sekolah sesuai kebijakan tata kelola."
  },

  library: {
    books: [
      { id: "bk-01", title: "Matematika Asyik untuk SMP Kelas VIII", author: "Dr. Dwi Rahmawati", category: "Pelajaran", format: "Cetak & E-Book", available: true, recommended: true },
      { id: "bk-02", title: "Eksperimen Sains Sederhana di Rumah", author: "Hendra Kusuma", category: "Sains", format: "E-Book PDF", available: true, recommended: true },
      { id: "bk-03", title: "Laskar Pelangi (Edisi Pelajar)", author: "Andrea Hirata", category: "Fiksi", format: "Cetak", available: false, recommended: false },
      { id: "bk-04", title: "Panduan Aman Berinternet bagi Remaja", author: "Tim Literasi Digital", category: "Teknologi", format: "E-Book PDF", available: true, recommended: true },
      { id: "bk-05", title: "Atlas Nusantara & Budaya Indonesia", author: "Balai Pustaka", category: "Referensi", format: "Cetak", available: true, recommended: false }
    ],
    loans: [
      { id: "ln-1", title: "Atlas Nusantara & Budaya Indonesia", borrowDate: "05 Des 2026", dueDate: "12 Des 2026", status: "Terlambat 2 hari", fineNote: "Segera kembalikan ke Perpustakaan" },
      { id: "ln-2", title: "Komik Sains: Tubuh Manusia", borrowDate: "20 Nov 2026", dueDate: "27 Nov 2026", status: "Dikembalikan", fineNote: "Tepat waktu" }
    ]
  },

  documents: [
    { id: "doc-1", name: "Kartu Pelajar Digital SMP Lab Malang", type: "Identitas Resmi", issued: "Berlaku 2026/2027", status: "Tersedia", restricted: false },
    { id: "doc-2", name: "Kartu Peserta PAS Ganjil 2026/2027", type: "Ujian", issued: "13 Des 2026", status: "Siap Unduh", restricted: false },
    { id: "doc-3", name: "Jadwal Pelajaran Resmi Kelas VIII-A", type: "Akademik", issued: "Semester Ganjil", status: "Tersedia", restricted: false },
    { id: "doc-4", name: "E-Progress Report Tengah Semester (QR Verified)", type: "Rapor", issued: "18 Okt 2026", status: "Terbit", restricted: false },
    { id: "doc-5", name: "Surat Keterangan Siswa Aktif (Disetujui TU)", type: "Surat", issued: "01 Des 2026", status: "Disetujui", restricted: false },
    { id: "doc-6", name: "Dokumen Data Keluarga & Pembayaran", type: "Sensitif", issued: "Akses Dibatasi", status: "Khusus Portal Orang Tua", restricted: true }
  ],

  gamification: {
    badges: [
      { icon: "🌟", name: "Penjelajah Bab 1", desc: "Menyelesaikan 5+ materi pembelajaran", unlocked: true },
      { icon: "⏱️", name: "Tepat Waktu", desc: "Mengumpulkan 3 tugas berturut-turut sebelum deadline", unlocked: true },
      { icon: "💬", name: "Aktif Bertanya", desc: "Berdiskusi sopan dan konstruktif di forum mapel", unlocked: true },
      { icon: "🔬", name: "Peneliti Muda", desc: "Menyelesaikan simulasi lab virtual IPA", unlocked: true },
      { icon: "📚", name: "Kutu Buku", desc: "Membaca 3 e-book dari perpustakaan digital", unlocked: false }
    ],
    weeklyTargets: [
      { label: "Selesaikan 4 materi baru", current: 3, target: 4 },
      { label: "Kerjakan 2 tugas sebelum tenggat", current: 2, target: 2 },
      { label: "Latihan 1 kuis formatif", current: 1, target: 1 }
    ]
  },

  plannerItems: [
    { id: "pl-1", text: "Pelajari Operasi Hitung Campuran (PDF 8 hal.)", subject: "Matematika", due: "Hari ini · 19:00", done: false },
    { id: "pl-2", text: "Finalisasi paragraf 3 Recount Text", subject: "Bahasa Inggris", due: "15 Des · 18:00", done: false },
    { id: "pl-3", text: "Kembalikan Atlas Nusantara ke perpustakaan", subject: "Perpustakaan", due: "15 Des · 07:00", done: false },
    { id: "pl-4", text: "Selesaikan simulasi mikroskop IPA", subject: "IPA Terpadu", due: "13 Des", done: true }
  ],

  notes: [
    {
      id: "nt-1",
      subject: "Matematika",
      chapter: "Bab 1 – Bilangan",
      updatedAt: "14 Des 2026",
      title: "Ringkasan Aturan Tanda Bilangan Bulat",
      content: "Positif × Negatif = Negatif. Negatif × Negatif = Positif. Selalu kerjakan tanda kurung dan perkalian/pembagian terlebih dahulu sebelum tambah/kurang."
    },
    {
      id: "nt-2",
      subject: "IPA Terpadu",
      chapter: "Bab 1 – Sel",
      updatedAt: "12 Des 2026",
      title: "Perbedaan Sel Hewan dan Sel Tumbuhan",
      content: "Sel tumbuhan punya dinding sel, kloroplas, dan vakuola besar. Sel hewan tidak punya dinding sel dan kloroplas, tetapi punya sentriol."
    },
    {
      id: "nt-3",
      subject: "Bahasa Inggris",
      chapter: "Unit 1 – Recount",
      updatedAt: "10 Des 2026",
      title: "Kata Penghubung Waktu (Time Connectives)",
      content: "Gunakan First, Then, Next, After that, Finally bersama kata kerja bentuk kedua (Verb 2: went, saw, visited, enjoyed)."
    }
  ],

  virtualClasses: [
    {
      id: "vc-1",
      subject: "Bahasa Inggris",
      topic: "Klinik Persiapan PAS: Reading & Recount Writing",
      teacher: "Pak Andi Wijaya, S.Pd.",
      schedule: "14 Des 2026 · 15:30 WIB",
      status: "Segera Dimulai",
      meetingUrl: "https://meet.google.com/contoh-smplab-ing",
      materialName: "Slide_Review_PAS_Inggris.pdf",
      recordingAvailable: false
    },
    {
      id: "vc-2",
      subject: "Matematika",
      topic: "Pembahasan Soal Cerita Bilangan Bulat",
      teacher: "Pak Budi Santoso, S.Pd.",
      schedule: "11 Des 2026 · 15:00 WIB",
      status: "Rekaman Tersedia",
      meetingUrl: null,
      materialName: "Catatan_Papan_Tulis_Bab1.pdf",
      recordingAvailable: true
    }
  ],

  notifications: [
    { id: "nf-1", type: "Ujian", title: "Ulangan Harian 2 Matematika sudah dibuka", time: "30 menit lalu", unread: true, targetPage: "cbt" },
    { id: "nf-2", type: "Diskusi", title: "Pak Budi membalas pertanyaanmu di Forum Matematika", time: "1 jam lalu", unread: true, targetPage: "diskusi" },
    { id: "nf-3", type: "Deadline", title: "Pengingat: LKPD Matematika jatuh tempo besok", time: "2 jam lalu", unread: true, targetPage: "tugas" },
    { id: "nf-4", type: "Nilai", title: "Nilai Proyek Poster Bahasa Indonesia (92) dipublikasikan", time: "Kemarin", unread: false, targetPage: "nilai" },
    { id: "nf-5", type: "Pengumuman", title: "Jadwal PAS Ganjil 2026/2027 diterbitkan", time: "Kemarin", unread: false, targetPage: "pengumuman" }
  ]
};
