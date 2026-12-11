export type ApplicantProgramCode = 'reguler' | 'icp' | 'tahfiz' | 'inklusi';

export interface ProgramHighlightTile {
  title: string;
  detail: string;
}

export interface ProgramSelectionItem {
  title: string;
  description: string;
}

export interface ApplicantProgramTheme {
  code: ApplicantProgramCode;
  displayTitle: string;
  shortTitle: string;
  badgeText: string;
  tagline: string;
  overview: string;
  academicHref: string;
  quotaLabel: string;
  pageBgClass: string;
  heroGradientClass: string;
  heroOrbPrimaryClass: string;
  heroOrbSecondaryClass: string;
  badgePillClass: string;
  accentCardBorderClass: string;
  accentSoftBgClass: string;
  accentTextClass: string;
  progressFillClass: string;
  tabActiveClass: string;
  stepActiveClass: string;
  examCardSubtitle: string;
  interviewCardSubtitle: string;
  programTestLabel: string;
  highlights: ProgramHighlightTile[];
  selectionItems: ProgramSelectionItem[];
  preparationChecklist: string[];
  stageGuidance: {
    paymentPending: string;
    paymentRejected: string;
    selectionPending: string;
    selectionScheduled: string;
    selectionPassed: string;
    selectionFailed: string;
    acceptedFinal: string;
    enrolled: string;
  };
}

export function normalizeApplicantProgramCode(
  programChoice?: string | null,
  programLabel?: string | null
): ApplicantProgramCode {
  const raw = `${programChoice ?? ''} ${programLabel ?? ''}`.trim().toLowerCase();
  if (raw.includes('icp') || raw.includes('cambridge') || raw.includes('internasional')) {
    return 'icp';
  }
  if (raw.includes('tahfiz') || raw.includes('tahfidz') || raw.includes('quran')) {
    return 'tahfiz';
  }
  if (raw.includes('inklusi')) {
    return 'inklusi';
  }
  return 'reguler';
}

const PROGRAM_THEMES: Record<ApplicantProgramCode, ApplicantProgramTheme> = {
  reguler: {
    code: 'reguler',
    displayTitle: 'Program Reguler',
    shortTitle: 'Reguler',
    badgeText: 'Jalur Program Reguler • Kurikulum Merdeka SNP',
    tagline: 'Belajar Tuntas, Lesson Study UM & Pengalaman EDUI',
    overview:
      'Jalur pendidikan berstandar nasional dengan pendekatan Mastery Learning, supervisi Lesson Study Universitas Negeri Malang, dan pengenalan dunia usaha/industri (EDUI).',
    academicHref: '/akademik/reguler',
    quotaLabel: '4 Kelas Rombel • 128 Murid',
    pageBgClass:
      'bg-[radial-gradient(ellipse_at_top_left,_rgba(10,61,98,0.08),_transparent_55%),radial-gradient(ellipse_at_top_right,_rgba(200,147,50,0.08),_transparent_50%)] bg-slate-50',
    heroGradientClass: 'from-[#062940] via-[#0A3D62] to-[#154D78]',
    heroOrbPrimaryClass: 'bg-[#C89332]/20',
    heroOrbSecondaryClass: 'bg-sky-400/15',
    badgePillClass: 'bg-amber-400/20 text-[#F4E2BD] border-amber-300/30',
    accentCardBorderClass: 'border-[#C8DFEE]',
    accentSoftBgClass: 'bg-[#F0F7FC]',
    accentTextClass: 'text-[#0A3D62]',
    progressFillClass: 'from-[#C89332] to-amber-400',
    tabActiveClass: 'bg-[#0A3D62] text-white shadow-sm',
    stepActiveClass: 'border-[#0A3D62] bg-[#EBF3F8] text-[#062940]',
    examCardSubtitle: 'Tes Literasi, Numerasi & Pengetahuan Dasar SNP',
    interviewCardSubtitle: 'Wawancara Kesiapan Belajar Mandiri & Komitmen Orang Tua',
    programTestLabel: 'Nilai Tes Pemetaan Program',
    highlights: [
      {
        title: 'Kurikulum Merdeka & Mastery Learning',
        detail: 'Pembelajaran tuntas menggunakan modul adaptif dan klinik penguatan kompetensi esensial murid.',
      },
      {
        title: 'EDUI (Edukasi Dunia Usaha & Industri)',
        detail: 'Observasi dan pengenalan keterampilan dunia usaha/industri nyata sejak jenjang SMP.',
      },
      {
        title: 'Model Riset & Lesson Study UM',
        detail: 'Pembelajaran disupervisi langsung bersama pakar pendidikan Universitas Negeri Malang.',
      },
      {
        title: 'Karakter PKH, Pramuka & TaBaQu',
        detail: 'Pembinaan kemandirian di Kelas VII dan tata baca Al-Qur\'an terpadu di Kelas VIII.',
      },
    ],
    selectionItems: [
      {
        title: 'Tes Akademik Dasar',
        description: 'Mengukur kemampuan literasi membaca, numerasi matematika, dan pemahaman sains dasar jenjang SD/MI.',
      },
      {
        title: 'Wawancara Calon Murid & Orang Tua',
        description: 'Menggali motivasi belajar, kebiasaan disiplin, minat bakat, dan dukungan keluarga.',
      },
      {
        title: 'Verifikasi Nilai Rapor & Portofolio',
        description: 'Peninjauan capaian rapor sekolah asal sebagai bagian dari pemetaan awal kelas belajar.',
      },
    ],
    preparationChecklist: [
      'Pelajari kembali materi inti Bahasa Indonesia, Matematika, dan IPA kelas IV–VI SD/MI.',
      'Siapkan data rapor semester akhir SD/MI dan sertifikat prestasi (bila ada).',
      'Pastikan hadir minimal 30 menit sebelum jadwal tes akademik & wawancara dimulai.',
    ],
    stageGuidance: {
      paymentPending:
        'Bukti bayar formulir jalur Reguler Anda sedang diperiksa panitia SPMB. Setelah diverifikasi, akses jadwal seleksi akan terbuka.',
      paymentRejected:
        'Bukti bayar formulir memerlukan perbaikan. Segera hubungi panitia SPMB atau kirim ulang bukti transfer yang valid.',
      selectionPending:
        'Pembayaran formulir jalur Reguler telah diverifikasi. Panitia sedang menjadwalkan sesi Tes Akademik dan Wawancara untuk Anda.',
      selectionScheduled:
        'Jadwal Tes Akademik dan Wawancara jalur Reguler telah terbit. Periksa tanggal, waktu, dan lokasi di bawah ini.',
      selectionPassed:
        'Selamat! Anda dinyatakan LULUS seleksi Jalur Program Reguler. Lengkapi 5 kategori data daftar ulang di bawah agar resmi terdaftar.',
      selectionFailed:
        'Terima kasih telah mengikuti seleksi Program Reguler SMP Laboratorium UM. Hubungi panitia bila memerlukan informasi lanjutan.',
      acceptedFinal:
        'Data daftar ulang Program Reguler telah disetujui panitia! Ikuti informasi pengambilan seragam sembari menunggu aktivasi akun portal.',
      enrolled:
        'Selamat datang di keluarga besar Program Reguler SMP Laboratorium UM! Akun Portal Murid dan Orang Tua Anda sudah aktif.',
    },
  },
  icp: {
    code: 'icp',
    displayTitle: 'ICP (International Class Program)',
    shortTitle: 'ICP Cambridge',
    badgeText: 'Jalur Program ICP • Cambridge Lower Secondary',
    tagline: 'Kurikulum Merdeka + Cambridge (Math, Science, English) & Bilingual',
    overview:
      'Program kelas internasional dengan pengantar dwibahasa yang mengintegrasikan Kurikulum Merdeka bersama Cambridge Lower Secondary, program LABEL, IPT, Checkpoint, dan EFA.',
    academicHref: '/akademik/icp',
    quotaLabel: '2 Kelas Rombel • 64 Murid',
    pageBgClass:
      'bg-[radial-gradient(ellipse_at_top_left,_rgba(15,118,110,0.09),_transparent_55%),radial-gradient(ellipse_at_top_right,_rgba(6,182,212,0.09),_transparent_50%)] bg-slate-50',
    heroGradientClass: 'from-[#042F2E] via-[#0F766E] to-[#0E7490]',
    heroOrbPrimaryClass: 'bg-teal-300/20',
    heroOrbSecondaryClass: 'bg-cyan-300/15',
    badgePillClass: 'bg-teal-300/20 text-teal-100 border-teal-200/30',
    accentCardBorderClass: 'border-teal-200',
    accentSoftBgClass: 'bg-teal-50/70',
    accentTextClass: 'text-teal-800',
    progressFillClass: 'from-teal-400 to-cyan-300',
    tabActiveClass: 'bg-[#0F766E] text-white shadow-sm',
    stepActiveClass: 'border-teal-500 bg-teal-50 text-teal-900',
    examCardSubtitle: 'Tes Akademik + Kemampuan Bahasa Inggris, Math & Science',
    interviewCardSubtitle: 'Wawancara Kesiapan Bilingual & Komunikasi Global',
    programTestLabel: 'Nilai Tes Program ICP (Bilingual & Cambridge Readiness)',
    highlights: [
      {
        title: 'Cambridge Lower Secondary',
        detail: 'Integrasi kurikulum Cambridge untuk mata pelajaran English, Mathematics, dan Science.',
      },
      {
        title: 'Program LABEL & IPT',
        detail: 'Pembiasaan komunikasi bilingual dan penguatan kesiapan akademik berstandar internasional.',
      },
      {
        title: 'Asesmen Cambridge Checkpoint',
        detail: 'Evaluasi progresif internasional guna memetakan capaian murid secara objektif.',
      },
      {
        title: 'English Fun Adventure (EFA)',
        detail: 'Kegiatan imersi bahasa Inggris yang interaktif, kolaboratif, dan menyenangkan.',
      },
    ],
    selectionItems: [
      {
        title: 'Tes Akademik & Penalaran Bilingual',
        description: 'Evaluasi Matematika, IPA, dan Bahasa Inggris dengan pengantar soal dwibahasa.',
      },
      {
        title: 'Tes Program Khusus ICP',
        description: 'Mengukur pemahaman bacaan Bahasa Inggris, kosakata ilmiah dasar, dan kesiapan kelas bilingual.',
      },
      {
        title: 'Wawancara Bahasa Inggris & Komitmen',
        description: 'Interaksi singkat berbahasa Inggris bersama penguji serta dialog kesiapan bersama orang tua.',
      },
    ],
    preparationChecklist: [
      'Latih pemahaman kosakata dasar Bahasa Inggris untuk topik Science dan Mathematics.',
      'Siapkan perkenalan diri singkat dalam Bahasa Inggris untuk sesi wawancara bilingual.',
      'Lampirkan sertifikat lomba Bahasa Inggris/Sains/Matematika atau kursus bila dimiliki.',
    ],
    stageGuidance: {
      paymentPending:
        'Bukti bayar formulir jalur ICP sedang diperiksa panitia. Setelah terverifikasi, Anda dapat memantau jadwal tes bilingual ICP.',
      paymentRejected:
        'Bukti bayar formulir belum dapat disetujui. Silakan periksa catatan panitia dan lakukan konfirmasi ulang.',
      selectionPending:
        'Pembayaran formulir jalur ICP sudah diverifikasi. Panitia sedang menjadwalkan Tes Akademik, Tes ICP Bilingual, dan Wawancara.',
      selectionScheduled:
        'Jadwal Tes & Wawancara jalur ICP sudah tersedia! Siapkan kemampuan Bahasa Inggris, Matematika, dan Sains Anda.',
      selectionPassed:
        'Congratulations! Anda dinyatakan LULUS seleksi Program ICP (Cambridge). Segera lengkapi data daftar ulang di bawah.',
      selectionFailed:
        'Terima kasih telah mengikuti seleksi Program ICP. Tetap semangat dan silakan konsultasikan opsi jalur dengan panitia SPMB.',
      acceptedFinal:
        'Daftar ulang Program ICP telah diverifikasi! Informasi jadwal seragam dan aktivasi akun Portal Murid segera dikirimkan.',
      enrolled:
        'Welcome to ICP SMP Laboratorium UM! Akun Portal Murid (termasuk akses Cambridge) dan Portal Orang Tua telah aktif.',
    },
  },
  tahfiz: {
    code: 'tahfiz',
    displayTitle: 'Program Tahfiz',
    shortTitle: 'Program Tahfiz',
    badgeText: 'Jalur Program Tahfiz • Metode UMMI & Adab',
    tagline: 'Metode UMMI, Pondok Tahfiz, LABBAIK & Uji Publik (Wisuda Tahfiz)',
    overview:
      'Program pembinaan hafalan dan tartil Al-Qur\'an terpadu menggunakan Metode UMMI, ekosistem Pondok Tahfiz, pembiasaan adab LABBAIK, serta evaluasi Uji Publik (Wisuda Tahfiz).',
    academicHref: '/akademik/tahfiz',
    quotaLabel: '2 Kelas Rombel • 64 Murid',
    pageBgClass:
      'bg-[radial-gradient(ellipse_at_top_left,_rgba(109,40,217,0.09),_transparent_55%),radial-gradient(ellipse_at_top_right,_rgba(200,147,50,0.09),_transparent_50%)] bg-slate-50',
    heroGradientClass: 'from-[#2E1065] via-[#5B21B6] to-[#6D28D9]',
    heroOrbPrimaryClass: 'bg-purple-300/20',
    heroOrbSecondaryClass: 'bg-amber-300/15',
    badgePillClass: 'bg-purple-300/20 text-purple-100 border-purple-200/30',
    accentCardBorderClass: 'border-purple-200',
    accentSoftBgClass: 'bg-purple-50/70',
    accentTextClass: 'text-purple-800',
    progressFillClass: 'from-amber-400 to-purple-300',
    tabActiveClass: 'bg-[#7C3AED] text-white shadow-sm',
    stepActiveClass: 'border-purple-500 bg-purple-50 text-purple-900',
    examCardSubtitle: 'Tes Akademik Dasar + Tes Baca, Tajwid & Hafalan Al-Qur\'an',
    interviewCardSubtitle: 'Wawancara Komitmen Tahfiz, Adab & Pendampingan Orang Tua',
    programTestLabel: 'Nilai Tes Program Tahfiz (Tartil, Tajwid & Hafalan)',
    highlights: [
      {
        title: 'Metode UMMI Terpadu',
        detail: 'Bimbingan tahsin, tajwid, dan tartil berstandar mutu bersama pembina tahfiz kompeten.',
      },
      {
        title: 'Pondok Tahfiz',
        detail: 'Ekosistem halaqah dan murajaah terjadwal agar hafalan kuat tanpa mengganggu akademik.',
      },
      {
        title: 'Program Adab LABBAIK',
        detail: 'Pembiasaan sholat berjamaah, dhuha, dan adab Qur\'ani sehari-hari di Masjid Baitul \'Ilmi.',
      },
      {
        title: 'Uji Publik (Wisuda Tahfiz)',
        detail: 'Tasmi\' dan munaqosah terbuka bersama orang tua untuk mengukur ketuntasan hafalan murid.',
      },
    ],
    selectionItems: [
      {
        title: 'Tes Akademik Dasar',
        description: 'Pemetaan literasi dan numerasi untuk memastikan keseimbangan capaian Kurikulum Merdeka.',
      },
      {
        title: 'Tes Program Tahfiz (Praktik Al-Qur\'an)',
        description: 'Penilaian kefasihan makharijul huruf, tajwid, kelancaran bacaan (tartil), dan uji hafalan surah pilihan.',
      },
      {
        title: 'Wawancara Komitmen Keluarga',
        description: 'Keselarasan komitmen murid dan orang tua dalam mendampingi murajaah harian dan pembiasaan adab.',
      },
    ],
    preparationChecklist: [
      'Lakukan murajaah surah-surah pilihan / Juz 30 dengan memperhatikan tajwid dan makhraj.',
      'Siapkan diri untuk praktik membaca Al-Qur\'an dan menyambung ayat di hadapan pembina.',
      'Bawa mushaf Al-Qur\'an pribadi atau sertifikat/syahadah tahfiz sebelumnya (jika ada).',
    ],
    stageGuidance: {
      paymentPending:
        'Bukti bayar formulir jalur Tahfiz sedang diperiksa panitia. Setelah diverifikasi, jadwal tes tahfiz & akademik akan muncul di sini.',
      paymentRejected:
        'Bukti bayar formulir ditolak. Mohon periksa alasan penolakan atau hubungi panitia SPMB untuk perbaikan.',
      selectionPending:
        'Pembayaran formulir jalur Tahfiz telah diverifikasi. Panitia sedang menjadwalkan Tes Akademik, Tes Baca/Hafalan Al-Qur\'an, dan Wawancara.',
      selectionScheduled:
        'Jadwal Tes Tahfiz & Wawancara telah ditetapkan! Perbanyak murajaah dan persiapkan diri dengan tenang.',
      selectionPassed:
        'Alhamdulillah! Anda dinyatakan LULUS seleksi Program Tahfiz. Silakan lengkapi data daftar ulang di bawah ini.',
      selectionFailed:
        'Terima kasih telah mengikuti seleksi Program Tahfiz SMP Laboratorium UM. Teruslah mencintai dan menghafal Al-Qur\'an.',
      acceptedFinal:
        'Berkas dan pembayaran daftar ulang Program Tahfiz telah diverifikasi! Menunggu jadwal seragam dan aktivasi akun portal.',
      enrolled:
        'Ahlan wa Sahlan di Program Tahfiz SMP Laboratorium UM! Akun Portal Murid (dengan menu Murojaah & Tasmi\') serta Portal Orang Tua sudah aktif.',
    },
  },
  inklusi: {
    code: 'inklusi',
    displayTitle: 'Program Pendidikan Inklusi',
    shortTitle: 'Program Inklusi',
    badgeText: 'Jalur Program Inklusi • Binaan Khusus P2LP UM',
    tagline: 'Setiap Anak Berharga, Pendampingan GPK, PPI & Ramah Anak',
    overview:
      'Layanan pendidikan adaptif ramah anak di bawah binaan pakar P2LP UM dengan Program Pembelajaran Individual (PPI), Guru Pendamping Khusus (GPK), Kelas Pengembangan Diri, dan Outdoor Learning.',
    academicHref: '/akademik/inklusi',
    quotaLabel: 'Layanan Terpadu • 4 Murid',
    pageBgClass:
      'bg-[radial-gradient(ellipse_at_top_left,_rgba(30,122,70,0.09),_transparent_55%),radial-gradient(ellipse_at_top_right,_rgba(52,211,153,0.09),_transparent_50%)] bg-slate-50',
    heroGradientClass: 'from-[#064E3B] via-[#166534] to-[#1E7A46]',
    heroOrbPrimaryClass: 'bg-emerald-300/20',
    heroOrbSecondaryClass: 'bg-lime-300/15',
    badgePillClass: 'bg-emerald-300/20 text-emerald-100 border-emerald-200/30',
    accentCardBorderClass: 'border-emerald-200',
    accentSoftBgClass: 'bg-emerald-50/70',
    accentTextClass: 'text-emerald-800',
    progressFillClass: 'from-emerald-400 to-teal-300',
    tabActiveClass: 'bg-[#1E7A46] text-white shadow-sm',
    stepActiveClass: 'border-emerald-500 bg-emerald-50 text-emerald-900',
    examCardSubtitle: 'Asesmen Pemetaan Profil Belajar Ramah Anak (Non-Kompetitif)',
    interviewCardSubtitle: 'Wawancara Kolaboratif Orang Tua & Guru Pendamping Khusus (GPK)',
    programTestLabel: 'Skor Pemetaan & Observasi Profil Belajar',
    highlights: [
      {
        title: 'Program Pembelajaran Individual (PPI)',
        detail: 'Target dan modifikasi materi belajar disesuaikan secara personal dengan kebutuhan tiap murid.',
      },
      {
        title: 'Guru Pendamping Khusus (GPK)',
        detail: 'Pendampingan langsung tenaga pendidik khusus terlatih binaan pakar pendidikan inklusi UM.',
      },
      {
        title: 'Kelas Pengembangan Diri',
        detail: 'Latihan kemandirian, keterampilan hidup sehari-hari, komunikasi fungsional, dan minat bakat.',
      },
      {
        title: 'Outdoor Learning Ramah Anak',
        detail: 'Aktivitas belajar luar ruang untuk melatih adaptasi sosial dalam lingkungan bebas perundungan.',
      },
    ],
    selectionItems: [
      {
        title: 'Asesmen Pemetaan Kebutuhan Belajar',
        description: 'Observasi ramah anak untuk memahami kekuatan, gaya komunikasi, dan dukungan belajar yang tepat bagi murid.',
      },
      {
        title: 'Wawancara Kolaboratif Orang Tua & GPK',
        description: 'Diskusi mendalam bersama orang tua mengenai riwayat tumbuh kembang dan rencana penyusunan PPI.',
      },
      {
        title: 'Peninjauan Catatan Pendukung',
        description: 'Menelaah laporan perkembangan SD/MI atau dokumen hasil observasi psikolog/terapis (bila tersedia).',
      },
    ],
    preparationChecklist: [
      'Siapkan catatan riwayat belajar atau hasil asesmen psikolog/terapis sebelumnya (bila ada).',
      'Orang tua diharapkan mendampingi langsung saat sesi observasi dan wawancara bersama tim GPK.',
      'Sampaikan kondisi spesifik, minat, serta hal yang membuat anak nyaman saat belajar di tab Data Diri.',
    ],
    stageGuidance: {
      paymentPending:
        'Bukti bayar formulir jalur Inklusi sedang diverifikasi panitia. Setelah selesai, jadwal asesmen ramah anak bersama tim GPK akan tampil di sini.',
      paymentRejected:
        'Bukti bayar formulir memerlukan konfirmasi ulang. Silakan hubungi panitia SPMB untuk dibantu secara langsung.',
      selectionPending:
        'Pembayaran formulir jalur Inklusi telah terverifikasi. Tim GPK dan panitia sedang menyiapkan jadwal observasi ramah anak & diskusi orang tua.',
      selectionScheduled:
        'Jadwal Asesmen Ramah Anak & Wawancara Kolaboratif GPK telah terbit. Orang tua dimohon mendampingi murid pada sesi tersebut.',
      selectionPassed:
        'Selamat! Ananda diterima di Program Pendidikan Inklusi. Silakan lengkapi data daftar ulang (termasuk informasi kebutuhan belajar) agar tim GPK dapat menyiapkan PPI.',
      selectionFailed:
        'Terima kasih atas kepercayaan Bapak/Ibu mengikuti pemetaan Program Inklusi. Tim SPMB siap memberikan informasi konsultasi lanjutan.',
      acceptedFinal:
        'Daftar ulang Program Inklusi telah terverifikasi! Tim GPK akan menyiapkan pendampingan awal sembari menunggu aktivasi akun portal.',
      enrolled:
        'Selamat bergabung di ekosistem Ramah Anak SMP Laboratorium UM! Akun Portal Murid (dengan menu Program Inklusi & PPI) dan Portal Orang Tua sudah aktif.',
    },
  },
};

export function getApplicantProgramTheme(
  programChoice?: string | null,
  programLabel?: string | null
): ApplicantProgramTheme {
  const code = normalizeApplicantProgramCode(programChoice, programLabel);
  return PROGRAM_THEMES[code];
}
