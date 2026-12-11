/**
 * Konten Terverifikasi & Referensi Halaman Akademik Publik SMP Laboratorium UM
 *
 * Rujukan:
 * - 13_MASTER_MODULES.md (Modul CMS: WEB-HOME-01, WEB-PRF-01, WEB-ACA-01)
 * - 05_PRD_WEB_PPDB.md (Spesifikasi Fitur Akademik)
 * - legacy/prototype/public/akademik.html (Referensi Teks Kurikulum & Program)
 * - docs/public-site-inventory.md (Token & Standar Desain Publik)
 */

export type AcademicProgramSlug = 'reguler' | 'icp' | 'tahfiz' | 'inklusi';

export interface ProgramCurriculumHighlight {
  title: string;
  detail: string;
}

export interface AcademicProgramDetail {
  id: AcademicProgramSlug;
  slug: AcademicProgramSlug;
  ppdbCode: 'reguler' | 'icp' | 'tahfidz' | 'inklusi';
  name: string;
  shortName: string;
  subtitle: string;
  category: string;
  badge: string;
  tagline: string;
  description: string;
  overviewParagraphs: string[];
  keyFeatures: string[];
  curriculumHighlights: ProgramCurriculumHighlight[];
  evaluationPoints: string[];
  graduateTargets: string[];
  quotaSummary: {
    rombelLabel: string;
    quotaLabel: string;
    note: string;
  };
  imageSrc: string;
  imageAlt: string;
  focusPillars: string;
}

export interface LearningApproachPoint {
  title: string;
  subtitle: string;
  description: string;
  iconName: 'microscope' | 'book-open' | 'heart-handshake' | 'sparkles';
}

export interface DevelopmentCluster {
  name: string;
  description: string;
  examples: string[];
}

export const ACADEMIC_HERO = {
  badge: 'Kurikulum & Keunggulan Belajar',
  title: 'Program Pendidikan & Pendekatan Akademik',
  affiliation: 'P2LP Universitas Negeri Malang',
  description:
    'Menyelenggarakan pendidikan holistik berbasis ketuntasan belajar, kurikulum nasional, integrasi internasional Cambridge, pembinaan adab tahfiz, serta layanan inklusi ramah anak sebagai laboratorium model inovasi pembelajaran.',
};

export const ACADEMIC_PROGRAMS: AcademicProgramDetail[] = [
  {
    id: 'reguler',
    slug: 'reguler',
    ppdbCode: 'reguler',
    name: 'Program Reguler',
    shortName: 'Program Reguler',
    subtitle: 'Kurikulum Merdeka SNP',
    category: 'Standar Nasional Pendidikan (SNP)',
    badge: 'Kurikulum Merdeka',
    tagline: 'Berorientasi Belajar Tuntas & Pembentukan Karakter Mandiri',
    description:
      'Program pendidikan formal berstandar nasional dengan penguatan nalar kritis, modul pembelajaran mandiri, metode Lesson Study, dan pengalaman EDUI untuk memastikan penguasaan konsep esensial murid secara optimal.',
    overviewParagraphs: [
      'Program Reguler SMP Laboratorium UM merupakan jalur pendidikan utama berbasis Kurikulum Merdeka dan Standar Nasional Pendidikan (SNP) yang dirancang sebagai laboratorium inovasi pembelajaran di bawah binaan langsung P2LP Universitas Negeri Malang.',
      'Proses belajar menerapkan sistem belajar tuntas (Mastery Learning) dengan modul pembelajaran adaptif dan pendekatan Lesson Study UM, sehingga setiap murid mendapatkan pendampingan terstruktur sesuai gaya belajar dan potensinya.',
      'Selain penguasaan literasi, numerasi, dan sains-sosial, murid Program Reguler dibekali pengalaman nyata melalui program EDUI (Edukasi Dunia Usaha dan Industri), pembinaan karakter wajib PKH & Pramuka ARSIMBO di Kelas VII, serta TaBaQu di Kelas VIII.',
    ],
    keyFeatures: [
      'Penerapan Kurikulum Nasional SNP berbasis capaian pembelajaran tuntas (Mastery Learning)',
      'Pembelajaran kolaboratif dan kontekstual didukung perangkat media digital kelas serta EDUI',
      'Penguatan karakter wajib melalui TaBaQu dan Kepanduan Pramuka ARSIMBO',
      'Pemetaan potensi awal, bakat, dan gaya belajar murid secara berkelanjutan',
    ],
    curriculumHighlights: [
      {
        title: 'Kurikulum Merdeka & Mastery Learning',
        detail:
          'Pembelajaran berbasis proyek (P5) dan modul belajar tuntas yang memastikan setiap murid menguasai kompetensi esensial sebelum melangkah ke materi berikutnya.',
      },
      {
        title: 'EDUI (Edukasi Dunia Usaha dan Industri)',
        detail:
          'Program pengenalan dunia usaha, kewirausahaan, dan observasi industri nyata untuk melatih kreativitas, kemandirian, dan wawasan terapan murid.',
      },
      {
        title: 'Model Riset & Lesson Study UM',
        detail:
          'Perangkat ajar dan praktik kelas disupervisi secara kolaboratif oleh guru dan pakar pendidikan Universitas Negeri Malang.',
      },
      {
        title: 'Pembinaan Karakter Berjenjang',
        detail:
          'Penguatan kemandirian melalui PKH & Pramuka ARSIMBO (Kelas VII), TaBaQu (Kelas VIII), serta pemantapan portofolio belajar (Kelas IX).',
      },
    ],
    evaluationPoints: [
      'Asesmen harian, formatif, dan sumatif Kurikulum Merdeka yang terdokumentasi di Rapor Pendidikan Nasional.',
      'Klinik remidiasi dan pengayaan terarah untuk menjaga ketuntasan belajar setiap murid.',
      'Pelaporan perkembangan akademik, kehadiran, dan catatan karakter secara berkala melalui Portal Murid dan Portal Orang Tua.',
    ],
    graduateTargets: [
      'Memiliki fondasi literasi, numerasi, dan nalar ilmiah yang kuat sesuai Standar Nasional Pendidikan.',
      'Mandiri, disiplin, serta terbiasa bekerja kolaboratif dalam proyek nyata maupun kegiatan organisasi sekolah.',
      'Siap melanjutkan ke jenjang SMA/SMK unggulan maupun berpartisipasi pada berbagai kompetisi akademik dan non-akademik.',
    ],
    quotaSummary: {
      rombelLabel: '4 Kelas Rombel',
      quotaLabel: '128 Murid',
      note: 'Kuota reguler pada penerimaan murid baru SPMB (dapat diperbarui panitia melalui Timeline SPMB).',
    },
    imageSrc: '/images/keunggulan-01.jpg',
    imageAlt: 'Murid Program Reguler Kurikulum Merdeka SNP SMP Laboratorium UM',
    focusPillars: 'Fondasi Akademik Nasional & Kemandirian Belajar',
  },
  {
    id: 'icp',
    slug: 'icp',
    ppdbCode: 'icp',
    name: 'ICP (International Class Program)',
    shortName: 'Program ICP',
    subtitle: 'International Class Program',
    category: 'Integrasi Kurikulum Global',
    badge: 'Cambridge Lower Secondary',
    tagline: 'Wawasan Global, Komunikasi Dwibahasa, dan Nalar Internasional',
    description:
      'Program kelas internasional yang memadukan Kurikulum Merdeka nasional dengan kerangka Cambridge International (Science, Math, English). Dirancang untuk membiasakan murid bernalar global dalam lingkungan belajar bilingual.',
    overviewParagraphs: [
      'ICP (International Class Program) SMP Laboratorium UM mengintegrasikan Kurikulum Merdeka dengan kerangka Cambridge Lower Secondary secara berjenjang dan terstruktur.',
      'Pembelajaran dilaksanakan dalam lingkungan dwibahasa (Bahasa Indonesia dan Bahasa Inggris), khususnya pada mata pelajaran inti Cambridge yaitu English, Mathematics, dan Science, guna membiasakan murid berpikir kritis dan berkomunikasi ilmiah di tingkat global.',
      'Untuk memperkuat kompetensi bahasa dan kesiapan asesmen internasional, murid ICP mengikuti program khas seperti LABEL, IPT, English Fun Adventure (EFA), serta dipersiapkan menuju Cambridge Checkpoint Assessment.',
    ],
    keyFeatures: [
      'Pengantar pembelajaran dwibahasa (Bilingual: Bahasa Indonesia & Bahasa Inggris)',
      'Integrasi silabus Cambridge Lower Secondary (English, Mathematics, Science)',
      'Program pengayaan bahasa & akademik internasional: LABEL, IPT, Checkpoint, dan EFA',
      'Pengembangan proyek experiential learning dan pengayaan literasi global',
    ],
    curriculumHighlights: [
      {
        title: 'Cambridge Lower Secondary (Math, Science, English)',
        detail:
          'Penerapan silabus internasional Cambridge yang terintegrasi dengan Kurikulum Merdeka untuk mengasah problem solving dan literasi sains global.',
      },
      {
        title: 'LABEL & IPT (Penguatan Kompetensi Internasional)',
        detail:
          'Program pendampingan akademik dan pembiasaan bahasa Inggris terstruktur agar murid percaya diri menggunakan bahasa pengantar internasional.',
      },
      {
        title: 'Persiapan & Asesmen Cambridge Checkpoint',
        detail:
          'Evaluasi progresif berstandar Cambridge yang memetakan capaian kompetensi murid secara objektif di level internasional.',
      },
      {
        title: 'English Fun Adventure (EFA)',
        detail:
          'Kegiatan imersi bahasa Inggris yang interaktif dan kontekstual untuk melatih kelancaran komunikasi, presentasi, dan kolaborasi lintas budaya.',
      },
    ],
    evaluationPoints: [
      'Asesmen Kurikulum Merdeka Nasional dipadukan dengan Cambridge Progression Assessment.',
      'Cambridge Progression Report yang merinci capaian murid pada mata pelajaran English, Mathematics, dan Science.',
      'Portofolio proyek bilingual, presentasi ilmiah, dan evaluasi keterampilan komunikasi.',
    ],
    graduateTargets: [
      'Mampu berkomunikasi aktif secara lisan dan tulisan dalam Bahasa Inggris pada konteks akademik maupun global.',
      'Menguasai pola pikir analitis dan saintifik berstandar internasional melalui kurikulum Cambridge.',
      'Memiliki rekam jejak asesmen Cambridge Progression / Checkpoint dan siap bersaing di jenjang pendidikan bertaraf global.',
    ],
    quotaSummary: {
      rombelLabel: '2 Kelas Rombel',
      quotaLabel: '64 Murid',
      note: 'Kuota Program ICP pada SPMB dengan seleksi kemampuan akademik dan kesiapan pembelajaran bilingual.',
    },
    imageSrc: '/images/keunggulan-02.jpg',
    imageAlt: 'Pembelajaran sains dwibahasa Cambridge International Class Program',
    focusPillars: 'Kompetensi Global, Literasi Sains & Nalar Kritis',
  },
  {
    id: 'tahfiz',
    slug: 'tahfiz',
    ppdbCode: 'tahfidz',
    name: 'Program Tahfiz',
    shortName: 'Program Tahfiz',
    subtitle: "Program Tahfiz Al-Qur'an",
    category: 'Penguatan Karakter Religius',
    badge: 'Metode UMMI & Adab',
    tagline: 'Menghafal dengan Tartil, Mengamalkan dengan Beradab',
    description:
      'Program pembinaan hafalan dan tartil Al-Qur\'an terpadu dengan metode UMMI yang dipadukan secara harmonis dengan kurikulum akademik reguler, Pondok Tahfiz, LABBAIK, dan Uji Publik (Wisuda Tahfiz).',
    overviewParagraphs: [
      'Program Tahfiz SMP Laboratorium UM merupakan jalur unggulan yang memadukan penguasaan akademik Kurikulum Merdeka SNP dengan pembinaan hafalan Al-Qur\'an secara terstruktur, terukur, dan ramah terhadap perkembangan remaja.',
      'Pembelajaran baca-tulis dan hafalan Al-Qur\'an menggunakan Metode UMMI yang menekankan ketepatan makharijul huruf, kaidah tajwid, tartil, serta keterpaduan murajaah harian bersama pembina tahfiz yang berkompeten.',
      'Murid Program Tahfiz dibina melalui ekosistem Pondok Tahfiz, program pembiasaan adab dan ibadah LABBAIK, serta evaluasi terbuka melalui munaqosah dan Uji Publik (Wisuda Tahfiz) bersama orang tua.',
    ],
    keyFeatures: [
      'Bimbingan tahsin dan tahfiz terstruktur dengan metode UMMI, talaqqi, dan tartil',
      'Program Pondok Tahfiz serta pembiasaan adab dan ibadah harian melalui LABBAIK',
      'Pembiasaan sholat berjamaah dan penguatan karakter Qur\'ani di Masjid Baitul \'Ilmi',
      'Uji capaian berkala melalui tasmi\', munaqosah, dan Uji Publik (Wisuda Tahfiz)',
    ],
    curriculumHighlights: [
      {
        title: 'Metode UMMI Terpadu',
        detail:
          'Pembelajaran tahsin, tajwid, dan setoran hafalan Al-Qur\'an secara bertahap dengan standar mutu tartil dan pengawasan pembina bersertifikat.',
      },
      {
        title: 'Pondok Tahfiz',
        detail:
          'Program penguatan intensif halaqah dan murajaah terjadwal guna menjaga kualitas dan ketahanan hafalan murid tanpa mengabaikan capaian akademik.',
      },
      {
        title: 'LABBAIK (Pembiasaan Adab & Ibadah)',
        detail:
          'Integrasi akhlak mulia, kedisiplinan ibadah harian, sholat dhuha dan fardhu berjamaah, serta keteladanan sikap di lingkungan sekolah dan keluarga.',
      },
      {
        title: 'Uji Publik (Wisuda Tahfiz)',
        detail:
          'Evaluasi terbuka (tasmi\' dan munaqosah) yang disaksikan pembina dan orang tua sebagai bentuk akuntabilitas capaian hafalan murid.',
      },
    ],
    evaluationPoints: [
      'Catatan setoran harian, murajaah pekanan, dan ketepatan tajwid pada Buku Pantau Ibadah & Tasmi\'.',
      'Rapor Program Tahfiz bulanan dan akhir semester yang merinci capaian per surah dan juz.',
      'Evaluasi akademik Kurikulum Merdeka SNP tetap berjalan utuh sejajar dengan program reguler.',
    ],
    graduateTargets: [
      'Membaca Al-Qur\'an dengan tartil dan kaidah tajwid yang benar sesuai standar Metode UMMI.',
      'Memiliki capaian hafalan Al-Qur\'an teruji melalui munaqosah dan Uji Publik (Wisuda Tahfiz).',
      'Berakhlak Qur\'ani, beradab terhadap orang tua dan guru, serta tetap unggul dalam prestasi akademik.',
    ],
    quotaSummary: {
      rombelLabel: '2 Kelas Rombel',
      quotaLabel: '64 Murid',
      note: 'Kuota Program Tahfiz pada SPMB disertai pemetaan kemampuan baca Al-Qur\'an dan wawancara komitmen.',
    },
    imageSrc: '/images/keunggulan-03.jpg',
    imageAlt: 'Bimbingan tartil metode UMMI dan adab Program Tahfiz SMP Laboratorium UM',
    focusPillars: 'Spiritualitas Kokoh, Tartil Qur\'ani & Budi Pekerti',
  },
  {
    id: 'inklusi',
    slug: 'inklusi',
    ppdbCode: 'inklusi',
    name: 'Program Pendidikan Inklusi',
    shortName: 'Program Inklusi',
    subtitle: 'Program Inklusi',
    category: 'Layanan Pendidikan Ramah Anak',
    badge: 'Binaan Khusus P2LP UM',
    tagline: 'Setiap Anak Berharga, Tumbuh Bersama Tanpa Diskriminasi',
    description:
      'Layanan pendidikan adaptif ramah anak bagi murid berkebutuhan khusus dengan penyusunan Program Pembelajaran Individual (PPI), Guru Pendamping Khusus (GPK), Kelas Pengembangan Diri, dan Outdoor Learning.',
    overviewParagraphs: [
      'Program Pendidikan Inklusi SMP Laboratorium UM telah dirintis sejak tahun 2010/2011 dan menjadi salah satu rujukan praktik baik pendidikan inklusif ramah anak di Kota Malang di bawah supervisi pakar pendidikan khusus Universitas Negeri Malang.',
      'Setiap murid berkebutuhan khusus mendapatkan asesmen awal yang cermat untuk menyusun Program Pembelajaran Individual (PPI) yang adaptif, sehingga target belajar, modifikasi bahan ajar, serta bentuk asesmen selaras dengan kondisi dan potensi unik masing-masing anak.',
      'Pendampingan dilakukan secara kolaboratif oleh guru kelas dan Guru Pendamping Khusus (GPK), dilengkapi Kelas Pengembangan Diri, kegiatan Outdoor Learning, serta penguatan budaya empati di seluruh warga sekolah agar tercipta lingkungan aman tanpa diskriminasi.',
    ],
    keyFeatures: [
      'Penyusunan Program Pembelajaran Individual (PPI) adaptif sesuai profil kebutuhan murid',
      'Pendampingan oleh Guru Pendamping Khusus (GPK) binaan pakar pendidikan inklusi UM',
      'Kelas Pengembangan Diri dan Outdoor Learning untuk melatih kemandirian serta sosialisasi',
      'Edukasi empati dan toleransi antar-murid dalam ekosistem sekolah ramah anak bebas perundungan',
    ],
    curriculumHighlights: [
      {
        title: 'Program Pembelajaran Individual (PPI)',
        detail:
          'Rencana pembelajaran personal yang disusun bersama GPK, guru mata pelajaran, dan orang tua sesuai asesmen kebutuhan dan kekuatan murid.',
      },
      {
        title: 'Pendampingan Guru Pendamping Khusus (GPK)',
        detail:
          'Tenaga pendidik khusus binaan P2LP UM yang mendampingi adaptasi materi, bimbingan belajar individual, serta regulasi emosi murid.',
      },
      {
        title: 'Kelas Pengembangan Diri',
        detail:
          'Sesi pembinaan kemandirian, keterampilan hidup sehari-hari (life skills), komunikasi fungsional, dan eksplorasi bakat khusus murid.',
      },
      {
        title: 'Outdoor Learning & Ekosistem Ramah Anak',
        detail:
          'Pembelajaran luar ruang yang terarah untuk membangun kepercayaan diri, adaptasi sosial, dan interaksi positif bersama teman sebaya.',
      },
    ],
    evaluationPoints: [
      'Evaluasi PPI berkala yang menilai progres kemandirian, komunikasi, sosialisasi, dan capaian akademik adaptif.',
      'Penyesuaian instrumen asesmen yang adil sesuai karakteristik dan kebutuhan masing-masing murid.',
      'Rapor Program Khusus Inklusi dan konsultasi rutin tripartit antara GPK, wali kelas, dan orang tua.',
    ],
    graduateTargets: [
      'Tumbuh kemandirian diri, kepercayaan diri, serta keterampilan sosial dalam berinteraksi di masyarakat.',
      'Berkembang potensi akademik dan bakat personalnya secara optimal tanpa tekanan diskriminatif.',
      'Memiliki portofolio perkembangan PPI dan kesiapan transisi ke jenjang pendidikan atau pelatihan lanjutan.',
    ],
    quotaSummary: {
      rombelLabel: 'Layanan Terpadu',
      quotaLabel: '4 Murid',
      note: 'Kuota terbatas (bagian dari rombel reguler) untuk menjaga kualitas pendampingan individual oleh GPK.',
    },
    imageSrc: '/images/keunggulan-04.jpg',
    imageAlt: 'Ruang belajar ramah anak Program Pendidikan Inklusi SMP Laboratorium UM',
    focusPillars: 'Akses Berkeadilan, Empati Sosial & Kemandirian Murid',
  },
];

export function normalizeAcademicProgramSlug(rawSlug: string): AcademicProgramSlug | null {
  const normalized = rawSlug.trim().toLowerCase();
  if (normalized === 'reguler') return 'reguler';
  if (normalized === 'icp') return 'icp';
  if (normalized === 'tahfiz' || normalized === 'tahfidz') return 'tahfiz';
  if (normalized === 'inklusi') return 'inklusi';
  return null;
}

export function getAcademicProgramBySlug(rawSlug: string): AcademicProgramDetail | null {
  const slug = normalizeAcademicProgramSlug(rawSlug);
  if (!slug) return null;
  return ACADEMIC_PROGRAMS.find((item) => item.slug === slug) ?? null;
}

export const LEARNING_APPROACH: LearningApproachPoint[] = [
  {
    title: 'Model Riset & Lesson Study UM',
    subtitle: 'Binaan Pakar Pendidikan Universitas Negeri Malang',
    description:
      'Perencanaan (Plan), pelaksanaan & observasi (Do), serta refleksi (See) pembelajaran dilakukan secara kolaboratif guna terus meningkatkan kualitas interaksi dan pemahaman murid.',
    iconName: 'microscope',
  },
  {
    title: 'Sistem Belajar Tuntas (Mastery Learning)',
    subtitle: 'Modul Pembelajaran Berkesinambungan',
    description:
      'Setiap kompetensi dasar dipelajari hingga tuntas melalui modul adaptif, penugasan bermakna, dan remidiasi terarah sebelum melangkah ke materi tingkat berikutnya.',
    iconName: 'book-open',
  },
  {
    title: 'Penguatan Karakter & Adab Ta\'awun',
    subtitle: 'Integrasi Nilai TaBaQu & PKH',
    description:
      'Menyeimbangkan kecakapan kognitif dengan kematangan emosional dan spiritual. Disiplin, kejujuran, dan kepedulian lingkungan dilatihkan setiap hari dalam kultur sekolah.',
    iconName: 'sparkles',
  },
  {
    title: 'Ekosistem Ramah Anak & Inklusif',
    subtitle: 'Ruang Tumbuh yang Aman dan Nyaman',
    description:
      'Menerapkan prinsip perlindungan anak, anti-perundungan (zero tolerance to bullying), serta suasana belajar yang saling menghargai keberagaman minat dan kemampuan.',
    iconName: 'heart-handshake',
  },
];

export const STUDENT_DEVELOPMENT_AREAS = {
  mandatoryLevels: [
    {
      level: 'Kelas VII',
      program: 'Pendidikan Keterampilan Hidup (PKH) & Pramuka',
      description:
        'Fokus pada pembiasaan kemandirian diri, keterampilan sosial, kepanduan Pramuka ARSIMBO, dan kerja sama tim.',
    },
    {
      level: 'Kelas VIII',
      program: 'TaBaQu (Tahfiz & Tata Baca Al-Qur\'an Terpadu)',
      description:
        'Penguatan tartil, tajwid, adab qur\'ani, serta hafalan surat-surat pilihan sebagai benteng moral remaja.',
    },
  ],
  interestClusters: [
    {
      name: 'Sains, Teknologi & Riset',
      description: 'Pengembangan nalar komputasi, karya ilmiah remaja (KIR), robotika, dan pembinaan olimpiade sains.',
    },
    {
      name: 'Bahasa & Komunikasi Global',
      description: 'Klub bahasa (English Club, Mandarin dasar), public speaking, jurnalistik sekolah, dan broadcasting.',
    },
    {
      name: 'Seni Budaya & Kreativitas',
      description: 'Seni musik, karawitan tradisional, seni tari, fotografi, dan olah desain visual digital.',
    },
    {
      name: 'Olahraga & Kepemimpinan',
      description: 'Futsal, basket, bulu tangkis, bela diri, catur, Palang Merah Remaja (PMR), dan Pasukan Pengibar Bendera (Paskibra).',
    },
  ],
};
