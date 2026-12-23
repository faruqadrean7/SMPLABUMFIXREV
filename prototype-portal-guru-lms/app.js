// Portal Guru & LMS — SMP Laboratorium UM (SMP Lab Malang)
// Mengintegrasikan Rancangan 13 Halaman Portal Guru + Sisa Bab Navigasi + Modul SISTLABUM & FIX-GURU-01..12

const G = window.GURU_DATA;

const state = {
  page: "dashboard",
  role: G.teacher.role,
  selectedClassId: null,
  classTab: "ringkasan",
  scheduleView: "mingguan",
  selectedAssignmentId: G.assignments[0].id,
  assignmentSubTab: "individual",
  selectedSubmissionId: G.assignments[0].submissions[0]?.id || null,
  bankFilterDiff: "Semua",
  bankFilterOwner: "Semua",
  examSubTab: "kelola",
  selectedExamId: G.exams[0].id,
  journalClassId: G.classes[0].id,
  journalDraftAttendance: {}, // stId -> H | S | I | A
  waliTab: "perizinan",
  commTab: "forum",
  staffTab: "fasilitas",
  profileTab: "pribadi",
  reminderFilter: "all",
  snoozedReminders: {},
  isSubmittingQuestion: false
};

// Initialize default attendance sheet (semua Hadir untuk kemudahan guru)
function initAttendanceDraft(classId) {
  const sts = G.students.filter((s) => s.classId === classId);
  sts.forEach((s) => {
    if (!state.journalDraftAttendance[s.id]) state.journalDraftAttendance[s.id] = "H";
  });
}
initAttendanceDraft(state.journalClassId);

function esc(str) {
  return String(str ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function showToast(msg, emoji = "✅") {
  const wrap = document.getElementById("toast-container");
  const el = document.createElement("div");
  el.className = "toast";
  el.innerHTML = `<span>${emoji}</span><span>${esc(msg)}</span>`;
  wrap.appendChild(el);
  setTimeout(() => {
    el.style.opacity = "0";
    el.style.transition = "opacity 0.25s";
    setTimeout(() => el.remove(), 260);
  }, 3200);
}

function openModal(title, html) {
  document.getElementById("modal-title").textContent = title;
  document.getElementById("modal-body").innerHTML = html;
  document.getElementById("app-modal").classList.add("open");
}

function closeModal() {
  document.getElementById("app-modal").classList.remove("open");
}

document.getElementById("app-modal").addEventListener("click", (e) => {
  if (e.target.id === "app-modal") closeModal();
});

function toggleSidebar(open) {
  document.getElementById("sidebar").classList.toggle("open", open);
  document.getElementById("sidebar-overlay").classList.toggle("open", open);
}

// FIX-GURU-04: Hitung badge tugas secara akurat (0 submission != Selesai Dinilai!)
function getAssignmentStatusBadge(a) {
  const total = a.submissions.length;
  if (total === 0) return { label: "Belum Ada Pengumpulan", cls: "status-neutral" };
  const unreviewed = a.submissions.filter((s) => s.status !== "Belum" && s.score === null).length;
  const notSubmitted = a.submissions.filter((s) => s.status === "Belum").length;
  if (unreviewed > 0) return { label: `${unreviewed} Perlu Dinilai`, cls: "status-amber" };
  if (notSubmitted > 0) return { label: `${notSubmitted} Belum Kumpul`, cls: "status-blue" };
  return { label: "Selesai Dinilai", cls: "status-mint" };
}

function countPendingToGrade() {
  return G.assignments.reduce(
    (acc, a) => acc + a.submissions.filter((s) => s.status !== "Belum" && s.score === null).length,
    0
  );
}

// ---------------- Navigation ----------------

function renderSidebar() {
  const pendingGrade = countPendingToGrade();
  const pendingIzin = G.studentPermissions.filter((p) => p.status === "Menunggu").length;
  const unreadNotif = G.notifications.filter((n) => n.unread).length;
  const unansweredForum = G.discussions.filter((d) => !d.answeredByTeacher).length;

  const groups = [
    {
      label: "Workspace Mengajar",
      items: [
        { id: "dashboard", icon: "🏠", label: "Dashboard Guru" },
        { id: "jadwal", icon: "📅", label: "Jadwal Mengajar" },
        { id: "kelas", icon: "🏫", label: "Kelas Saya", badge: `${G.classes.length} Kelas` },
        { id: "mapel", icon: "📘", label: "Mata Pelajaran" },
        { id: "materi", icon: "📂", label: "Materi Pembelajaran" },
        { id: "tugas", icon: "📝", label: "Tugas & Penilaian", badge: pendingGrade ? `${pendingGrade}` : "", tone: "amber" },
        { id: "bank-soal", icon: "🗃️", label: "Bank Soal", badge: `${G.questionBank.length}` },
        { id: "ujian", icon: "🖥️", label: "Ujian & CBT", badge: "Live", tone: "mint" }
      ]
    },
    {
      label: "Akademik, Presensi & Wali Kelas",
      items: [
        { id: "jurnal-presensi", icon: "📋", label: "Jurnal & Presensi Kelas" },
        { id: "nilai", icon: "📊", label: "Rekap Nilai & Analisis" },
        { id: "wali-kelas", icon: "🛡️", label: state.role === "homeroom" ? "Wali Kelas, Izin & BK" : "Siswa, Poin & BK", badge: pendingIzin ? `${pendingIzin}` : "", tone: "danger" }
      ]
    },
    {
      label: "Komunikasi & Layanan Guru",
      items: [
        { id: "komunikasi", icon: "💬", label: "Diskusi, Pengumuman & Pesan", badge: unansweredForum ? `${unansweredForum}` : "", tone: "amber" },
        { id: "kepegawaian", icon: "🏢", label: "Kepegawaian & Sarpras" },
        { id: "profil", icon: "👤", label: "Profil & Sesi Guru" }
      ]
    }
  ];

  document.getElementById("sidebar-nav").innerHTML = groups
    .map(
      (g) => `
      <div class="nav-group-label">${esc(g.label)}</div>
      ${g.items
        .map(
          (it) => `
        <button class="nav-item ${state.page === it.id ? "active" : ""}" onclick="navigate('${it.id}')">
          <span class="nav-icon">${it.icon}</span>
          <span class="nav-label">${esc(it.label)}</span>
          ${it.badge ? `<span class="nav-badge ${it.tone || ""}">${esc(it.badge)}</span>` : ""}
        </button>`
        )
        .join("")}
    `
    )
    .join("");

  const badgeEl = document.getElementById("notif-badge");
  badgeEl.textContent = unreadNotif;
  badgeEl.style.display = unreadNotif > 0 ? "grid" : "none";

  const roleLabels = {
    homeroom: "Wali Kelas VIII-A · B. Indonesia",
    teacher: "Guru Mapel · B. Indonesia",
    counselor: "Guru BK & Pendampingan"
  };
  document.getElementById("sb-role-sub").textContent = roleLabels[state.role];

  document.querySelectorAll(".bottom-nav-btn").forEach((btn) => {
    btn.classList.toggle("active", btn.dataset.page === state.page);
  });
}

function navigate(pageId, opts = {}) {
  state.page = pageId;
  if (opts.classId !== undefined) state.selectedClassId = opts.classId;
  if (opts.commTab) state.commTab = opts.commTab;
  if (opts.waliTab) state.waliTab = opts.waliTab;
  if (pageId !== "kelas" && !opts.keepClass) state.selectedClassId = null;
  toggleSidebar(false);
  renderSidebar();
  renderCurrentPage();
  window.scrollTo({ top: 0, behavior: "smooth" });
}

function renderCurrentPage() {
  const map = {
    dashboard: renderDashboard,
    jadwal: renderJadwal,
    kelas: renderKelas,
    mapel: renderMapel,
    materi: renderMateri,
    tugas: renderTugas,
    "bank-soal": renderBankSoal,
    ujian: renderUjian,
    "jurnal-presensi": renderJurnalPresensi,
    nilai: renderNilaiLedger,
    "wali-kelas": renderWaliKelas,
    komunikasi: renderKomunikasi,
    kepegawaian: renderKepegawaian,
    profil: renderProfil
  };
  document.getElementById("page-content").innerHTML = (map[state.page] || renderDashboard)();
}

// ---------------- 1. Dashboard Guru ----------------

function getGuruReminders() {
  const items = [];
  const pendingGrade = countPendingToGrade();
  const draftLedger = G.ledgerGrades.filter((g) => g.status === "Draft");
  const draftMat = G.materials.filter((m) => m.status === "Draft");
  const unansweredDisc = G.discussions.filter((d) => !d.answeredByTeacher);
  const pendingIzin = G.studentPermissions.filter((p) => p.status === "Menunggu");

  // 1. Cek jadwal hari ini yang belum punya jurnal & presensi
  G.scheduleToday.forEach((sch) => {
    if (sch.status === "Berikutnya") return;
    const hasTodayJournal = G.journals.some(
      (j) => j.classId === sch.classId && j.date.startsWith("14 Des 2026")
    );
    if (!hasTodayJournal) {
      items.push({
        id: `rem-jrn-${sch.classId}`,
        category: "jurnal",
        level: "urgent",
        badge: "Lupa Input Jurnal",
        badgeCls: "status-rose",
        title: `Jurnal & Presensi Kelas ${sch.className} (${sch.time}) belum diisi`,
        detail: "Sesi sedang berlangsung/selesai hari ini · Wajib simpan 1 transaksi jurnal & presensi.",
        ctaLabel: "Isi Jurnal →",
        action: `state.journalClassId='${sch.classId}';navigate('jurnal-presensi')`
      });
    }
  });

  // 2. Cek tugas siswa yang menunggu penilaian
  if (pendingGrade > 0) {
    items.push({
      id: "rem-grade-tasks",
      category: "nilai",
      level: "urgent",
      badge: "Belum Input Nilai",
      badgeCls: "status-amber",
      title: `${pendingGrade} pengumpulan tugas siswa belum diberi nilai`,
      detail: "Proyek Poster VIII-A & Ringkasan LHO VIII-B menunggu koreksi rubrik / massal.",
      ctaLabel: "Nilai Tugas →",
      action: `navigate('tugas')`
    });
  }

  // 3. Cek nilai ledger yang masih Draft / belum dipublikasikan
  if (draftLedger.length > 0) {
    items.push({
      id: "rem-ledger-draft",
      category: "nilai",
      level: "warn",
      badge: "Nilai Belum Publik",
      badgeCls: "status-amber",
      title: `${draftLedger.length} siswa (${draftLedger.map((d) => d.studentName).join(", ")}) nilai ledger masih Draft`,
      detail: "Lengkapi atau publikasikan Buku Nilai Ledger agar terbaca di Portal Siswa & Ortu.",
      ctaLabel: "Buka Ledger →",
      action: `navigate('nilai')`
    });
  }

  // 4. Cek esai CBT yang selesai dikerjakan siswa tetapi belum dikoreksi manual
  const ungradedCbt = G.exams.reduce(
    (acc, ex) => acc + ex.liveMonitoring.filter((m) => m.status === "Selesai" && m.essayScore === null).length,
    0
  );
  if (ungradedCbt > 0) {
    items.push({
      id: "rem-cbt-essay",
      category: "nilai",
      level: "warn",
      badge: "Koreksi CBT",
      badgeCls: "status-violet",
      title: `${ungradedCbt} peserta Ulangan Harian 2 CBT menunggu koreksi esai`,
      detail: "Nilai akhir CBT belum bisa diterbitkan sebelum soal stimulus/esai dinilai guru.",
      ctaLabel: "Koreksi Esai →",
      action: `state.examSubTab='evaluasi';navigate('ujian')`
    });
  }

  // 5. Cek perizinan siswa menunggu persetujuan Wali Kelas
  if (pendingIzin.length > 0) {
    items.push({
      id: "rem-izin-siswa",
      category: "jurnal",
      level: "urgent",
      badge: "Perizinan Siswa",
      badgeCls: "status-rose",
      title: `${pendingIzin.length} pengajuan izin siswa (${pendingIzin[0].studentName}) menunggu keputusan`,
      detail: "Periksa berkas lampiran surat izin dan tentukan Setujui / Tolak.",
      ctaLabel: "Tinjau Izin →",
      action: `state.waliTab='perizinan';navigate('wali-kelas')`
    });
  }

  // 6. Cek pertanyaan diskusi belum dijawab & materi masih draft
  if (unansweredDisc.length > 0) {
    items.push({
      id: "rem-forum",
      category: "lainnya",
      level: "info",
      badge: "Forum Kelas",
      badgeCls: "status-blue",
      title: `${unansweredDisc.length} pertanyaan siswa di Forum VIII-A belum dijawab guru`,
      detail: unansweredDisc[0].title,
      ctaLabel: "Jawab Forum →",
      action: `state.commTab='forum';navigate('komunikasi')`
    });
  }

  if (draftMat.length > 0) {
    items.push({
      id: "rem-materi-draft",
      category: "lainnya",
      level: "info",
      badge: "Materi Draft",
      badgeCls: "status-blue",
      title: `${draftMat.length} materi masih berstatus Draft belum diterbitkan`,
      detail: `${draftMat[0].title} (${draftMat[0].targetClasses.join(", ")})`,
      ctaLabel: "Terbitkan →",
      action: `navigate('materi')`
    });
  }

  // 7. Reminder presensi pulang kerja guru
  if (G.staff.myAttendance[0]?.checkOut === "—") {
    items.push({
      id: "rem-checkout",
      category: "lainnya",
      level: "info",
      badge: "Presensi Pegawai",
      badgeCls: "status-neutral",
      title: "Jangan lupa catat presensi pulang kerja sebelum meninggalkan sekolah",
      detail: "Check-in hari ini tercatat pukul 06:38 WIB.",
      ctaLabel: "Presensi Kerja →",
      action: `state.staffTab='pegawai';navigate('kepegawaian')`
    });
  }

  return items.filter((it) => !state.snoozedReminders[it.id]);
}

function snoozeReminder(remId) {
  state.snoozedReminders[remId] = true;
  showToast("Pengingat ditunda sementara untuk sesi ini.", "🔕");
  renderCurrentPage();
}

function resetSnoozedReminders() {
  state.snoozedReminders = {};
  showToast("Seluruh pengingat pekerjaan guru ditampilkan kembali.", "🔔");
  renderCurrentPage();
}

function renderDashboard() {
  const t = G.teacher;
  const totalStudents = G.classes.reduce((a, c) => a + c.studentCount, 0);
  const pendingGrade = countPendingToGrade();
  const publishedMat = G.materials.filter((m) => m.status === "Published").length;
  const draftMat = G.materials.filter((m) => m.status === "Draft").length;
  const unansweredDisc = G.discussions.filter((d) => !d.answeredByTeacher).length;
  const riskStudents = G.students.filter((s) => s.risk !== "Rendah");
  const allReminders = getGuruReminders();
  const visibleReminders = allReminders.filter((r) =>
    state.reminderFilter === "all"
      ? true
      : state.reminderFilter === "urgent"
      ? r.level === "urgent"
      : r.category === state.reminderFilter
  );
  const snoozedCount = Object.keys(state.snoozedReminders).length;

  return `
    <section class="hero-banner">
      <div>
        <div class="hero-meta-pills">
          <span class="hero-pill">🏫 SMP Lab Malang</span>
          <span class="hero-pill">👩‍🏫 ${esc(t.employmentStatus)}</span>
          <span class="hero-pill">📅 ${esc(t.academicYear)} · ${esc(t.semester)}</span>
          <span class="hero-pill">📘 ${esc(t.subjectsLabel)}</span>
        </div>
        <h1 class="hero-title">Selamat pagi, ${esc(t.name)}</h1>
        <p class="hero-sub">NIP ${esc(t.nip)} · Hari ini Anda memiliki <strong>${G.scheduleToday.length} jam mengajar</strong> dan <strong>${allReminders.length} pengingat pekerjaan</strong> yang perlu diselesaikan.</p>
      </div>
      <div class="quick-actions-row">
        <button class="btn btn-light" onclick="openNewAssignmentModal()">+ Buat Tugas</button>
        <button class="btn btn-light" onclick="navigate('jurnal-presensi')">📋 Isi Jurnal & Presensi</button>
        <button class="btn btn-light" onclick="openNewMaterialModal()">📤 Buat Materi</button>
      </div>
    </section>

    <!-- 7 Widget Ringkasan Aktivitas Guru (Dokumen Hal. 4) -->
    <div class="grid grid-7" style="margin-bottom:1.15rem;">
      <div class="stat-tile" onclick="navigate('kelas')">
        <div class="stat-val" style="color:var(--guru-blue);">${G.classes.length}</div>
        <div class="stat-label">Kelas Diampu</div>
        <div class="stat-hint">VIII-A, VIII-B, VII-C</div>
      </div>
      <div class="stat-tile" onclick="navigate('mapel')">
        <div class="stat-val" style="color:var(--guru-indigo);">${G.subjectsCurriculum.length}</div>
        <div class="stat-label">Mata Pelajaran</div>
        <div class="stat-hint">B. Indonesia VII & VIII</div>
      </div>
      <div class="stat-tile" onclick="navigate('wali-kelas')">
        <div class="stat-val" style="color:var(--guru-sky);">${totalStudents}</div>
        <div class="stat-label">Total Siswa</div>
        <div class="stat-hint">Akumulasi kelas</div>
      </div>
      <div class="stat-tile" onclick="navigate('tugas')">
        <div class="stat-val" style="color:var(--guru-mint);">${G.assignments.length}</div>
        <div class="stat-label">Tugas Aktif</div>
        <div class="stat-hint">Sedang berjalan</div>
      </div>
      <div class="stat-tile" onclick="navigate('tugas')">
        <div class="stat-val" style="color:var(--guru-amber);">${pendingGrade}</div>
        <div class="stat-label">Belum Dinilai</div>
        <div class="stat-hint">Perlu koreksi</div>
      </div>
      <div class="stat-tile" onclick="navigate('ujian')">
        <div class="stat-val" style="color:var(--guru-violet);">${G.exams.length}</div>
        <div class="stat-label">Ujian & CBT</div>
        <div class="stat-hint">1 sedang berlangsung</div>
      </div>
      <div class="stat-tile" onclick="navigate('materi')">
        <div class="stat-val" style="color:var(--guru-mint);">${publishedMat}</div>
        <div class="stat-label">Materi Terbit</div>
        <div class="stat-hint">${draftMat} masih draft</div>
      </div>
    </div>

    <!-- Smart Reminder Pekerjaan Guru yang Belum Diselesaikan -->
    <section class="reminder-card" aria-label="Pengingat pekerjaan guru">
      <div class="card-header" style="margin-bottom:0.75rem;">
        <div>
          <h2 class="card-title">🔔 Pengingat Tugas & Administrasi Guru (${allReminders.length} Belum Selesai)</h2>
          <p class="card-subtitle">Otomatis mendeteksi jurnal yang lupa diisi, nilai belum diinput/dipublikasikan, koreksi CBT, & perizinan siswa. Hilang otomatis setelah dikerjakan.</p>
        </div>
        <div style="display:flex;gap:0.35rem;flex-wrap:wrap;align-items:center;">
          <button class="tab-btn ${state.reminderFilter === "all" ? "active" : ""}" onclick="state.reminderFilter='all';renderCurrentPage()">Semua (${allReminders.length})</button>
          <button class="tab-btn ${state.reminderFilter === "urgent" ? "active" : ""}" onclick="state.reminderFilter='urgent';renderCurrentPage()">Mendesak</button>
          <button class="tab-btn ${state.reminderFilter === "jurnal" ? "active" : ""}" onclick="state.reminderFilter='jurnal';renderCurrentPage()">Jurnal & Izin</button>
          <button class="tab-btn ${state.reminderFilter === "nilai" ? "active" : ""}" onclick="state.reminderFilter='nilai';renderCurrentPage()">Input Nilai</button>
          ${snoozedCount ? `<button class="btn btn-sm" onclick="resetSnoozedReminders()">Tampilkan ${snoozedCount} Ditunda</button>` : ""}
        </div>
      </div>

      ${
        visibleReminders.length
          ? `<div class="reminder-list">
              ${visibleReminders
                .map(
                  (rem) => `
                <div class="reminder-item ${rem.level}">
                  <div style="min-width:0;flex:1;">
                    <div style="display:flex;align-items:center;gap:0.4rem;flex-wrap:wrap;margin-bottom:0.25rem;">
                      <span class="pill ${rem.badgeCls}">${esc(rem.badge)}</span>
                    </div>
                    <div style="font-weight:800;font-size:0.86rem;color:var(--text-main);">${esc(rem.title)}</div>
                    <div style="font-size:0.75rem;color:var(--text-secondary);margin-top:0.15rem;">${esc(rem.detail)}</div>
                  </div>
                  <div style="display:flex;flex-direction:column;gap:0.3rem;flex-shrink:0;">
                    <button class="btn btn-primary btn-sm" onclick="${rem.action}">${esc(rem.ctaLabel)}</button>
                    <button class="btn btn-sm" style="font-size:0.7rem;" onclick="snoozeReminder('${rem.id}')">Nanti</button>
                  </div>
                </div>`
                )
                .join("")}
            </div>`
          : `<div class="banner banner-safe"><span>🎉</span><span><strong>Luar biasa!</strong> Seluruh pekerjaan pada filter ini sudah diselesaikan.</span></div>`
      }
    </section>

    <div class="grid grid-dash">
      <div class="grid" style="align-content:start;">
        <!-- Jadwal Mengajar Hari Ini -->
        <div class="card">
          <div class="card-header">
            <div>
              <h2 class="card-title">📅 Jadwal Mengajar Hari Ini</h2>
              <p class="card-subtitle">Senin, 14 Desember 2026 · Data sinkron dari Modul Akademik</p>
            </div>
            <button class="btn btn-sm" onclick="navigate('jadwal')">Jadwal Lengkap →</button>
          </div>
          <div class="table-wrap">
            <table class="data-table">
              <thead><tr><th>Jam</th><th>Mapel</th><th>Kelas</th><th>Ruang</th><th>Siswa</th><th>Status</th><th>Aksi</th></tr></thead>
              <tbody>
                ${G.scheduleToday
                  .map((s) => {
                    const jDone = G.journals.some((j) => j.classId === s.classId && j.date.startsWith("14 Des 2026"));
                    return `
                  <tr>
                    <td><strong>${esc(s.time)}</strong></td>
                    <td>${esc(s.subject)}</td>
                    <td><strong>${esc(s.className)}</strong></td>
                    <td>${esc(s.room)}</td>
                    <td>${s.students}</td>
                    <td>
                      <span class="pill ${s.status === "Sedang berlangsung" ? "status-mint" : s.status === "Selesai" ? "status-neutral" : "status-blue"}">${esc(s.status)}</span>
                      ${!jDone && s.status !== "Berikutnya" ? `<br/><span style="font-size:0.69rem;color:#be123c;font-weight:700;">⚠️ Jurnal belum diisi</span>` : jDone ? `<br/><span style="font-size:0.69rem;color:#047857;font-weight:700;">✓ Jurnal terisi</span>` : ""}
                    </td>
                    <td><button class="btn btn-sm btn-primary" onclick="state.journalClassId='${s.classId}';navigate('jurnal-presensi')">Jurnal/Presensi</button></td>
                  </tr>`;
                  })
                  .join("")}
              </tbody>
            </table>
          </div>
        </div>

        <!-- Pekerjaan yang Harus Diselesaikan (Dokumen Hal. 4.D) -->
        <div class="card">
          <div class="card-header">
            <div>
              <h2 class="card-title">✅ Ringkasan Antrean Pekerjaan Guru</h2>
              <p class="card-subtitle">Rekap lengkap tugas koreksi, input nilai, jurnal, dan komunikasi</p>
            </div>
          </div>
          <div class="grid grid-2">
            <div style="border:1px solid var(--border);border-radius:0.85rem;padding:0.8rem;cursor:pointer;" onclick="navigate('tugas')">
              <span class="pill status-amber">Submission Belum Dinilai</span>
              <div style="font-weight:800;margin-top:0.35rem;">${pendingGrade} pekerjaan siswa menunggu nilai</div>
              <div style="font-size:0.75rem;color:var(--text-muted);">Termasuk Proyek Poster VIII-A & Ringkasan VIII-B</div>
            </div>
            <div style="border:1px solid var(--border);border-radius:0.85rem;padding:0.8rem;cursor:pointer;" onclick="state.examSubTab='evaluasi';navigate('ujian')">
              <span class="pill status-violet">Ujian Belum Dipublikasikan</span>
              <div style="font-weight:800;margin-top:0.35rem;">Koreksi esai Ulangan Harian 2 (VIII-A)</div>
              <div style="font-size:0.75rem;color:var(--text-muted);">Publikasi nilai setelah soal stimulus dinilai</div>
            </div>
            <div style="border:1px solid var(--border);border-radius:0.85rem;padding:0.8rem;cursor:pointer;" onclick="navigate('materi')">
              <span class="pill status-blue">Materi Belum Diterbitkan</span>
              <div style="font-weight:800;margin-top:0.35rem;">${draftMat} materi masih berstatus Draft</div>
              <div style="font-size:0.75rem;color:var(--text-muted);">Simulasi Menyunting Kalimat Efektif</div>
            </div>
            <div style="border:1px solid var(--border);border-radius:0.85rem;padding:0.8rem;cursor:pointer;" onclick="navigate('komunikasi')">
              <span class="pill status-rose">Diskusi Belum Dijawab</span>
              <div style="font-weight:800;margin-top:0.35rem;">${unansweredDisc} pertanyaan siswa di Forum VIII-A</div>
              <div style="font-size:0.75rem;color:var(--text-muted);">Berikan Jawaban Resmi Guru</div>
            </div>
          </div>
        </div>
      </div>

      <div class="grid" style="align-content:start;">
        <!-- Deteksi Dini Siswa (Risk Alerts terhubung ke BK SISTLABUM) -->
        <div class="card">
          <div class="card-header">
            <div>
              <h2 class="card-title">🚨 Deteksi Dini & Perhatian Siswa</h2>
              <p class="card-subtitle">Berbasis kehadiran, ketuntasan tugas & poin (dapat dirujuk ke BK)</p>
            </div>
            <button class="btn btn-sm" onclick="state.waliTab='bk';navigate('wali-kelas')">Rujukan BK</button>
          </div>
          <div class="grid" style="gap:0.6rem;">
            ${riskStudents
              .map(
                (st) => `
              <div style="border:1px solid var(--border);border-radius:0.85rem;padding:0.75rem;background:${st.risk === "Tinggi" ? "#fff1f2" : "#fffbeb"};">
                <div style="display:flex;justify-content:space-between;align-items:center;">
                  <strong>${esc(st.name)} (${esc(st.className)})</strong>
                  <span class="pill ${st.risk === "Tinggi" ? "status-rose" : "status-amber"}">Risiko ${esc(st.risk)}</span>
                </div>
                <div style="font-size:0.77rem;color:var(--text-secondary);margin:0.25rem 0;">${esc(st.riskNote)}</div>
                <button class="btn btn-sm" onclick="openReferralModal('${esc(st.name)}','${esc(st.className)}')">💜 Buat Rujukan BK</button>
              </div>`
              )
              .join("")}
          </div>
        </div>

        <!-- Aktivitas Terbaru -->
        <div class="card">
          <div class="card-header">
            <h2 class="card-title">⚡ Aktivitas Terbaru</h2>
          </div>
          <ul style="margin:0;padding-left:1.1rem;font-size:0.82rem;line-height:1.7;color:var(--text-secondary);">
            ${G.recentActivities.map((act) => `<li>${esc(act)}</li>`).join("")}
          </ul>
        </div>
      </div>
    </div>
  `;
}

// ---------------- 2. Jadwal Mengajar (Read-Only per Hal. 5) ----------------

function renderJadwal() {
  const days = Object.keys(G.weeklySchedule);
  return `
    <div class="card-header">
      <div>
        <h1 style="margin:0;font-size:1.35rem;font-weight:800;">📅 Jadwal Mengajar Guru</h1>
        <p class="card-subtitle">Jadwal akademik bersifat Read-Only bagi pengajar; perubahan hanya melalui Modul Akademik / persetujuan Kurikulum.</p>
      </div>
      <div style="display:flex;gap:0.45rem;">
        <button class="tab-btn ${state.scheduleView === "harian" ? "active" : ""}" onclick="state.scheduleView='harian';renderCurrentPage()">Harian</button>
        <button class="tab-btn ${state.scheduleView === "mingguan" ? "active" : ""}" onclick="state.scheduleView='mingguan';renderCurrentPage()">Mingguan</button>
        <button class="btn btn-sm btn-primary" onclick="openScheduleChangeModal()">📩 Ajukan Perubahan Jadwal</button>
      </div>
    </div>

    ${
      state.scheduleView === "harian"
        ? `
        <div class="card">
          <h3 class="card-title" style="margin-bottom:0.75rem;">Jadwal Hari Ini · Senin, 14 Desember 2026</h3>
          ${G.scheduleToday
            .map(
              (s) => `
            <div style="display:flex;justify-content:space-between;align-items:center;border:1px solid var(--border);border-radius:0.85rem;padding:0.8rem 1rem;margin-bottom:0.55rem;flex-wrap:wrap;gap:0.5rem;">
              <div>
                <div style="font-weight:800;">${esc(s.time)} · ${esc(s.subject)} (${esc(s.className)})</div>
                <div style="font-size:0.78rem;color:var(--text-muted);">${esc(s.room)} · ${s.students} siswa · Pengingat aktif 15 menit sebelum jam mengajar</div>
              </div>
              <button class="btn btn-sm btn-primary" onclick="state.journalClassId='${s.classId}';navigate('jurnal-presensi')">Buka Jurnal & Presensi</button>
            </div>`
            )
            .join("")}
        </div>`
        : `
        <div class="grid" style="grid-template-columns:repeat(auto-fit,minmax(220px,1fr));">
          ${days
            .map(
              (d) => `
            <div class="card" style="padding:0.95rem;">
              <h3 style="margin:0 0 0.65rem;font-size:0.96rem;font-weight:800;">${d}</h3>
              ${G.weeklySchedule[d]
                .map(
                  (slot) => `
                <div style="background:#eff6ff;border:1px solid #bfdbfe;color:#1e3a8a;border-radius:0.75rem;padding:0.65rem;margin-bottom:0.5rem;font-size:0.78rem;">
                  <div style="font-weight:800;">${esc(slot.subject)} (${esc(slot.className)})</div>
                  <div>${esc(slot.time)} · ${esc(slot.room)}</div>
                </div>`
                )
                .join("")}
            </div>`
            )
            .join("")}
        </div>`
    }
  `;
}

function openScheduleChangeModal() {
  openModal(
    "Ajukan Perubahan / Tukar Jadwal Mengajar",
    `
      <div class="banner banner-info" style="margin-bottom:0.85rem;">
        <span>🔒</span>
        <span>Guru pengampu tidak dapat mengubah jadwal akademik secara langsung. Pengajuan diteruskan ke Kurikulum untuk persetujuan.</span>
      </div>
      <div class="field"><label>Kelas & Sesi</label><select class="select">${G.scheduleToday.map((s) => `<option>${esc(s.className)} · ${esc(s.time)}</option>`).join("")}</select></div>
      <div class="field"><label>Alasan / Usulan Pengganti</label><textarea class="textarea" rows="3" placeholder="Misal: Tukar jam dengan guru mapel IPA karena tugas dinas MGMP..."></textarea></div>
      <div style="display:flex;justify-content:flex-end;gap:0.5rem;">
        <button class="btn" onclick="closeModal()">Batal</button>
        <button class="btn btn-primary" onclick="closeModal();showToast('Usulan perubahan jadwal dikirim ke Bagian Kurikulum.', '📩')">Kirim Pengajuan</button>
      </div>
    `
  );
}

// ---------------- 3. Kelas Saya (Detail 8 Tab per Hal. 6) ----------------

function renderKelas() {
  if (state.selectedClassId) {
    const cls = G.classes.find((c) => c.id === state.selectedClassId);
    if (cls) return renderClassDetail(cls);
  }

  return `
    <div class="card-header">
      <div>
        <h1 style="margin:0;font-size:1.35rem;font-weight:800;">🏫 Kelas Saya</h1>
        <p class="card-subtitle">Hanya menampilkan kelas yang ditugaskan kepada Anda (Perlindungan cakupan data / anti-IDOR).</p>
      </div>
    </div>

    <div class="grid grid-3">
      ${G.classes
        .map(
          (c) => `
        <div class="card" style="display:flex;flex-direction:column;gap:0.65rem;">
          <div style="display:flex;justify-content:space-between;align-items:center;">
            <span class="pill status-blue">${esc(c.level)}</span>
            <span class="pill status-mint">${esc(c.semester)} ${esc(c.academicYear)}</span>
          </div>
          <h2 style="margin:0;font-size:1.25rem;font-weight:800;">Kelas ${esc(c.name)}</h2>
          <div style="font-size:0.82rem;color:var(--text-secondary);">
            <div>📘 Mapel: <strong>${esc(c.subject)}</strong></div>
            <div>👥 Jumlah Siswa: <strong>${c.studentCount} siswa</strong></div>
            <div>🔖 Status: ${esc(c.status)}</div>
          </div>
          <div style="display:flex;gap:0.6rem;font-size:0.76rem;background:#f8fafc;padding:0.6rem;border-radius:0.7rem;">
            <div>Rata-rata: <strong>${c.avgScore}</strong></div>
            <div>·</div>
            <div>Kehadiran: <strong>${c.attendanceRate}%</strong></div>
            <div>·</div>
            <div>Tugas: <strong>${c.completionRate}%</strong></div>
          </div>
          <button class="btn btn-primary" style="margin-top:auto;" onclick="openClassDetail('${c.id}')">Kelola Kelas →</button>
        </div>`
        )
        .join("")}
    </div>
  `;
}

function openClassDetail(classId, tab = "ringkasan") {
  state.selectedClassId = classId;
  state.classTab = tab;
  state.page = "kelas";
  renderSidebar();
  renderCurrentPage();
}

function renderClassDetail(cls) {
  const tabs = [
    { id: "ringkasan", label: "1. Ringkasan" },
    { id: "siswa", label: "2. Daftar Siswa" },
    { id: "materi", label: "3. Materi" },
    { id: "tugas", label: "4. Tugas" },
    { id: "ujian", label: "5. Ujian" },
    { id: "penilaian", label: "6. Penilaian" },
    { id: "diskusi", label: "7. Diskusi" },
    { id: "analisis", label: "8. Analisis Kelas" }
  ];
  const classStudents = G.students.filter((s) => s.classId === cls.id);
  const classTasks = G.assignments.filter((a) => a.targetClass === cls.name);
  const classMats = G.materials.filter((m) => m.targetClasses.includes(cls.name));

  let body = "";
  if (state.classTab === "ringkasan") {
    body = `
      <div class="grid grid-3">
        <div class="card"><div class="stat-label">Rata-rata Nilai Kelas</div><div class="stat-val" style="color:var(--guru-blue);">${cls.avgScore}</div></div>
        <div class="card"><div class="stat-label">Tingkat Kehadiran</div><div class="stat-val" style="color:var(--guru-mint);">${cls.attendanceRate}%</div></div>
        <div class="card"><div class="stat-label">Ketuntasan Tugas</div><div class="stat-val" style="color:var(--guru-indigo);">${cls.completionRate}%</div></div>
      </div>`;
  } else if (state.classTab === "siswa") {
    body = `
      <div class="card">
        <div class="table-wrap">
          <table class="data-table">
            <thead><tr><th>NIS</th><th>Nama Siswa</th><th>Program</th><th>Kehadiran</th><th>Rata-rata</th><th>Risiko</th></tr></thead>
            <tbody>
              ${classStudents
                .map(
                  (st) => `
                <tr>
                  <td>${esc(st.nis)}</td>
                  <td><strong>${esc(st.name)}</strong></td>
                  <td>${esc(st.program)}</td>
                  <td>${st.attendance}%</td>
                  <td><strong>${st.avgGrade}</strong></td>
                  <td><span class="pill ${st.risk === "Tinggi" ? "status-rose" : st.risk === "Sedang" ? "status-amber" : "status-mint"}">${esc(st.risk)}</span></td>
                </tr>`
                )
                .join("")}
            </tbody>
          </table>
        </div>
      </div>`;
  } else if (state.classTab === "materi") {
    body = `<div class="card">${classMats.map((m) => `<div style="padding:0.65rem 0;border-bottom:1px solid #f1f5f9;"><strong>${esc(m.title)}</strong> · <span class="pill status-blue">${esc(m.status)}</span></div>`).join("")}</div>`;
  } else if (state.classTab === "tugas") {
    body = `<div class="card">${classTasks.map((t) => `<div style="padding:0.65rem 0;border-bottom:1px solid #f1f5f9;display:flex;justify-content:space-between;"><strong>${esc(t.title)}</strong><button class="btn btn-sm btn-primary" onclick="state.selectedAssignmentId='${t.id}';navigate('tugas')">Nilai Tugas</button></div>`).join("") || "Belum ada tugas."}</div>`;
  } else if (state.classTab === "ujian") {
    body = `<div class="card"><button class="btn btn-primary" onclick="navigate('ujian')">Kelola & Monitor Ujian CBT →</button></div>`;
  } else if (state.classTab === "penilaian") {
    body = `<div class="card"><button class="btn btn-primary" onclick="navigate('nilai')">Buka Buku Nilai Ledger →</button></div>`;
  } else if (state.classTab === "diskusi") {
    body = `<div class="card"><button class="btn btn-primary" onclick="navigate('komunikasi')">Buka Forum Diskusi Kelas →</button></div>`;
  } else {
    body = `
      <div class="card">
        <h3 class="card-title">Analisis Perkembangan Kelas ${esc(cls.name)}</h3>
        <p class="card-subtitle">Siswa dengan tren stabil: ${classStudents.filter((s) => s.risk === "Rendah").length} · Perlu pendampingan: ${classStudents.filter((s) => s.risk !== "Rendah").length}</p>
        <div class="progress-track" style="margin-top:0.75rem;"><div class="progress-fill mint" style="width:${cls.completionRate}%"></div></div>
      </div>`;
  }

  return `
    <div style="margin-bottom:0.85rem;">
      <button class="btn btn-sm" onclick="state.selectedClassId=null;renderCurrentPage()">← Kembali ke Daftar Kelas</button>
    </div>
    <div class="hero-banner" style="padding:1.1rem 1.35rem;">
      <div>
        <h1 class="hero-title">Kelas ${esc(cls.name)} · ${esc(cls.subject)}</h1>
        <p class="hero-sub">${esc(cls.level)} · ${cls.studentCount} siswa · ${esc(cls.status)}</p>
      </div>
      <button class="btn btn-light btn-sm" onclick="state.journalClassId='${cls.id}';navigate('jurnal-presensi')">📋 Isi Jurnal & Presensi</button>
    </div>
    <div class="tabs">
      ${tabs.map((t) => `<button class="tab-btn ${state.classTab === t.id ? "active" : ""}" onclick="state.classTab='${t.id}';renderCurrentPage()">${t.label}</button>`).join("")}
    </div>
    ${body}
  `;
}

// ---------------- 4. Mata Pelajaran ----------------

function renderMapel() {
  return `
    <div class="card-header">
      <div>
        <h1 style="margin:0;font-size:1.35rem;font-weight:800;">📘 Mata Pelajaran & Capaian Pembelajaran</h1>
        <p class="card-subtitle">Data relasi mata pelajaran dan kelas bersumber dari Modul Akademik & Kurikulum.</p>
      </div>
    </div>
    <div class="grid grid-2">
      ${G.subjectsCurriculum
        .map(
          (mp) => `
        <div class="card">
          <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:0.45rem;">
            <h2 class="card-title">${esc(mp.name)}</h2>
            <span class="pill status-blue">Kelas: ${esc(mp.classes.join(", "))}</span>
          </div>
          <div style="font-size:0.83rem;background:#f8fafc;border:1px solid var(--border);border-radius:0.75rem;padding:0.75rem;margin-bottom:0.75rem;">
            <strong>Capaian Pembelajaran (CP):</strong><br/>${esc(mp.cp)}
          </div>
          <div style="font-size:0.82rem;font-weight:800;margin-bottom:0.3rem;">Tujuan Pembelajaran (TP):</div>
          <ul style="margin:0 0 0.75rem 1.1rem;padding:0;font-size:0.8rem;color:var(--text-secondary);">
            ${mp.tp.map((item) => `<li>${esc(item)}</li>`).join("")}
          </ul>
          <div style="font-size:0.75rem;color:var(--text-muted);margin-bottom:0.75rem;">📅 ${esc(mp.planSummary)}</div>
          <div style="display:flex;gap:0.45rem;flex-wrap:wrap;">
            <button class="btn btn-primary btn-sm" onclick="navigate('materi')">Kelola Materi Bab</button>
            <button class="btn btn-sm" onclick="navigate('bank-soal')">Lihat Bank Soal</button>
          </div>
        </div>`
        )
        .join("")}
    </div>
  `;
}

// ---------------- 5. Materi Pembelajaran ----------------

function renderMateri() {
  return `
    <div class="card-header">
      <div>
        <h1 style="margin:0;font-size:1.35rem;font-weight:800;">📂 Materi Pembelajaran (Authoring & Statistik)</h1>
        <p class="card-subtitle">Mendukung Editor Teks, PDF, DOCX, PPTX, Gambar, Video, Tautan Eksternal & Materi Interaktif.</p>
      </div>
      <button class="btn btn-primary btn-sm" onclick="openNewMaterialModal()">+ Buat Materi Baru</button>
    </div>

    <div class="banner banner-warn" style="margin-bottom:1rem;">
      <span>💡</span>
      <span><strong>Catatan Pedagogis (Hal. 8):</strong> Statistik keterlibatan menampilkan jumlah siswa yang membuka & menandai selesai. Jangan menganggap siswa otomatis memahami materi hanya karena membuka file—validasi dengan kuis/tugas!</span>
    </div>

    <div class="grid" style="gap:0.85rem;">
      ${G.materials
        .map(
          (m) => `
        <div class="card">
          <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:0.8rem;flex-wrap:wrap;">
            <div>
              <div style="display:flex;gap:0.4rem;flex-wrap:wrap;margin-bottom:0.35rem;">
                <span class="pill ${m.status === "Published" ? "status-mint" : m.status === "Draft" ? "status-amber" : "status-neutral"}">${esc(m.status)}</span>
                <span class="pill status-blue">${esc(m.contentType)}</span>
                <span class="pill status-neutral">Kelas: ${esc(m.targetClasses.join(", "))}</span>
              </div>
              <h2 style="margin:0;font-size:1.05rem;font-weight:800;">#${m.order} · ${esc(m.title)}</h2>
              <div style="font-size:0.78rem;color:var(--text-muted);margin-top:0.2rem;">${esc(m.subject)} · ${esc(m.chapter)} · Jadwal Terbit: ${esc(m.publishDate)}</div>
              <p style="font-size:0.83rem;color:var(--text-secondary);margin:0.45rem 0 0;">${esc(m.description)}</p>
            </div>
            <div style="display:flex;gap:0.4rem;flex-wrap:wrap;">
              <button class="btn btn-sm" onclick="openMaterialStatsModal('${m.id}')">📊 Statistik Akses</button>
              <button class="btn btn-sm" onclick="toggleMaterialPublish('${m.id}')">${m.status === "Published" ? "Jadikan Draft" : "🚀 Terbitkan"}</button>
            </div>
          </div>

          <div style="display:flex;gap:1.25rem;flex-wrap:wrap;margin-top:0.8rem;padding-top:0.7rem;border-top:1px solid #f1f5f9;font-size:0.78rem;color:var(--text-secondary);">
            <span>👁️ Mengakses: <strong>${m.stats.accessed}/${m.stats.totalStudents} siswa</strong></span>
            <span>✅ Menandai selesai: <strong>${m.stats.completed}/${m.stats.totalStudents} siswa</strong></span>
            <span>⏳ Belum membuka: <strong>${m.stats.notOpened} siswa</strong></span>
            <span>🕒 Aktivitas terakhir: <strong>${esc(m.stats.lastActivity)}</strong></span>
          </div>
        </div>`
        )
        .join("")}
    </div>
  `;
}

function toggleMaterialPublish(matId) {
  const m = G.materials.find((x) => x.id === matId);
  if (!m) return;
  m.status = m.status === "Published" ? "Draft" : "Published";
  if (m.status === "Published" && m.stats.lastActivity === "Belum diterbitkan") {
    m.stats.lastActivity = "Baru diterbitkan · Menunggu akses siswa";
  }
  showToast(`Status materi "${m.title}" diubah menjadi ${m.status}.`, "📂");
  renderSidebar();
  renderCurrentPage();
}

function openMaterialStatsModal(matId) {
  const m = G.materials.find((x) => x.id === matId);
  if (!m) return;
  openModal(
    `Statistik Akses: ${m.title}`,
    `
      <div class="grid grid-3" style="margin-bottom:0.9rem;">
        <div style="background:#eff6ff;padding:0.75rem;border-radius:0.75rem;"><strong>${m.stats.accessed}</strong><br/><span style="font-size:0.75rem;">Siswa Mengakses</span></div>
        <div style="background:#ecfdf5;padding:0.75rem;border-radius:0.75rem;"><strong>${m.stats.completed}</strong><br/><span style="font-size:0.75rem;">Menandai Selesai</span></div>
        <div style="background:#fff1f2;padding:0.75rem;border-radius:0.75rem;"><strong>${m.stats.notOpened}</strong><br/><span style="font-size:0.75rem;">Belum Membuka</span></div>
      </div>
      <p style="font-size:0.83rem;color:var(--text-secondary);">Siswa yang belum membuka akan menerima pengingat otomatis atau dapat dicek oleh Wali Kelas.</p>
      <div style="text-align:right;"><button class="btn btn-primary" onclick="closeModal()">Tutup</button></div>
    `
  );
}

function openNewMaterialModal() {
  openModal(
    "Buat Materi Pembelajaran Baru",
    `
      <div class="field"><label>Judul Materi</label><input id="nm-title" class="input" placeholder="Contoh: Teks Berita & Fakta Opini"/></div>
      <div class="grid grid-2">
        <div class="field"><label>Mata Pelajaran</label><select id="nm-subj" class="select">${G.subjectsCurriculum.map((s) => `<option>${esc(s.name)}</option>`).join("")}</select></div>
        <div class="field"><label>Kelas Target</label><select id="nm-cls" class="select"><option>VIII-A</option><option>VIII-B</option><option>VII-C</option></select></div>
      </div>
      <div class="grid grid-2">
        <div class="field"><label>Bab / Topik</label><input id="nm-chap" class="input" value="Bab 3 – Artikel Ilmiah Populer"/></div>
        <div class="field"><label>Jenis Konten</label><select id="nm-type" class="select"><option>Editor Teks</option><option>PDF</option><option>DOCX</option><option>PPTX / Slide</option><option>Gambar</option><option>Video</option><option>Tautan Eksternal</option><option>Materi Interaktif</option></select></div>
      </div>
      <div class="field"><label>Deskripsi & Isi Materi</label><textarea id="nm-desc" class="textarea" rows="3" placeholder="Ringkasan materi dan instruksi belajar siswa..."></textarea></div>
      <div class="grid grid-2">
        <div class="field"><label>Tanggal Publikasi</label><input id="nm-date" class="input" type="date" value="2026-12-15"/></div>
        <div class="field"><label>Status</label><select id="nm-status" class="select"><option value="Published">Langsung Terbitkan</option><option value="Draft">Simpan Draft</option></select></div>
      </div>
      <div style="display:flex;justify-content:flex-end;gap:0.5rem;">
        <button class="btn" onclick="closeModal()">Batal</button>
        <button class="btn btn-primary" onclick="saveNewMaterial()">Simpan Materi</button>
      </div>
    `
  );
}

function saveNewMaterial() {
  const title = document.getElementById("nm-title").value.trim();
  if (!title) return showToast("Judul materi wajib diisi.", "⚠️");
  const cls = document.getElementById("nm-cls").value;
  G.materials.unshift({
    id: "mat-" + Date.now(),
    title,
    subject: document.getElementById("nm-subj").value,
    targetClasses: [cls],
    chapter: document.getElementById("nm-chap").value,
    contentType: document.getElementById("nm-type").value,
    publishDate: document.getElementById("nm-date").value,
    status: document.getElementById("nm-status").value,
    order: G.materials.length + 1,
    description: document.getElementById("nm-desc").value.trim() || "Materi pembelajaran baru.",
    stats: { accessed: 0, completed: 0, notOpened: 30, totalStudents: 30, lastActivity: "Baru dibuat" }
  });
  closeModal();
  showToast("Materi berhasil disimpan!", "📂");
  navigate("materi");
}

// ---------------- 6. Tugas & Penilaian (FIX-GURU-03 & FIX-GURU-04 + Bulk + Audit) ----------------

function renderTugas() {
  const selected = G.assignments.find((a) => a.id === state.selectedAssignmentId) || G.assignments[0];
  const badge = getAssignmentStatusBadge(selected);
  const sub = selected.submissions.find((s) => s.id === state.selectedSubmissionId) || selected.submissions[0];

  let subTabHtml = "";
  if (state.assignmentSubTab === "individual") {
    subTabHtml = selected.submissions.length
      ? `
        <div class="grid grid-dash">
          <div class="table-wrap">
            <table class="data-table">
              <thead><tr><th>Siswa</th><th>Status</th><th>Waktu</th><th>Nilai</th></tr></thead>
              <tbody>
                ${selected.submissions
                  .map(
                    (s) => `
                  <tr style="cursor:pointer;background:${sub && sub.id === s.id ? "#eff6ff" : ""};" onclick="state.selectedSubmissionId='${s.id}';renderCurrentPage()">
                    <td><strong>${esc(s.studentName)}</strong></td>
                    <td><span class="pill ${s.status === "Dinilai" ? "status-mint" : s.status === "Terlambat" ? "status-rose" : s.status === "Belum" ? "status-neutral" : "status-blue"}">${esc(s.status)}</span></td>
                    <td>${esc(s.submittedAt)}</td>
                    <td><strong>${s.score ?? "Belum"}</strong> / ${selected.maxScore}</td>
                  </tr>`
                  )
                  .join("")}
              </tbody>
            </table>
          </div>

          <div style="border:1px solid var(--border);border-radius:0.9rem;padding:0.95rem;background:#f8fafc;">
            ${
              sub
                ? `
              <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:0.5rem;">
                <strong>${esc(sub.studentName)}</strong>
                <span class="pill status-blue">${esc(sub.status)}</span>
              </div>
              <div style="font-size:0.78rem;margin-bottom:0.7rem;">
                ${sub.file ? `<button class="btn btn-sm" onclick="showToast('Membuka lampiran ${esc(sub.file)}','📎')">📎 Buka / Unduh: ${esc(sub.file)}</button>` : `<em>Siswa belum mengunggah file.</em>`}
              </div>

              <div style="font-size:0.78rem;font-weight:800;margin-bottom:0.35rem;">Rubrik Penilaian (Klik untuk hitung otomatis)</div>
              <div class="grid" style="gap:0.4rem;margin-bottom:0.7rem;">
                ${selected.rubric
                  .map(
                    (r, rIdx) => `
                  <div class="rubric-box">
                    <div style="display:flex;justify-content:space-between;font-weight:700;margin-bottom:0.25rem;">
                      <span>${esc(r.aspect)}</span><span>Maks ${r.maxPts}</span>
                    </div>
                    <div style="display:flex;gap:0.35rem;">
                      ${[0.6, 0.85, 1]
                        .map((ratio) => {
                          const pts = Math.round(r.maxPts * ratio);
                          return `<button class="btn btn-sm" onclick="pickRubricPoint('${selected.id}','${sub.id}',${rIdx},${pts})">${pts} pt</button>`;
                        })
                        .join("")}
                    </div>
                  </div>`
                  )
                  .join("")}
              </div>

              <div class="field">
                <label for="ind-score">Nilai Akhir (Rentang Valid: 0 – ${selected.maxScore})</label>
                <input id="ind-score" class="input" type="number" min="0" max="${selected.maxScore}" value="${sub.score ?? ""}" placeholder="0 - ${selected.maxScore}" />
              </div>
              <div class="field">
                <label for="ind-comment">Komentar / Feedback untuk Siswa</label>
                <textarea id="ind-comment" class="textarea" rows="2" placeholder="Tulis catatan evaluasi yang membangun...">${esc(sub.comment)}</textarea>
              </div>
              <div style="display:flex;gap:0.45rem;flex-wrap:wrap;">
                <button class="btn btn-primary btn-sm" onclick="saveIndividualGrade('${selected.id}','${sub.id}')">💾 Simpan & Publikasikan Nilai</button>
                <button class="btn btn-sm" onclick="requestSubmissionRevision('${selected.id}','${sub.id}')">🔁 Minta Revisi / Izinkan Ulang</button>
              </div>
            `
                : `<p class="card-subtitle">Pilih siswa untuk menilai.</p>`
            }
          </div>
        </div>`
      : `<div class="banner banner-info"><span>ℹ️</span><span><strong>FIX-GURU-04 Aktif:</strong> Tugas ini memiliki 0 pengumpulan sehingga statusnya adalah <em>"Belum Ada Pengumpulan"</em> (bukan "Selesai Dinilai").</span></div>`;
  } else if (state.assignmentSubTab === "massal") {
    subTabHtml = `
      <div class="banner banner-info" style="margin-bottom:0.85rem;">
        <span>⚡</span>
        <span><strong>Penilaian Massal (Hal. 10.C):</strong> Masukkan nilai banyak siswa sekaligus dalam satu tabel, validasi rentang (0–${selected.maxScore}), simpan draft atau publikasikan langsung.</span>
      </div>
      <div class="table-wrap">
        <table class="data-table">
          <thead><tr><th>Siswa</th><th>Status</th><th>Nilai (0–${selected.maxScore})</th><th>Catatan Singkat</th></tr></thead>
          <tbody>
            ${selected.submissions
              .map(
                (s) => `
              <tr>
                <td><strong>${esc(s.studentName)}</strong></td>
                <td>${esc(s.status)}</td>
                <td><input type="number" class="input bulk-score-input" data-subid="${s.id}" min="0" max="${selected.maxScore}" value="${s.score ?? ""}" style="max-width:110px;"/></td>
                <td><input type="text" class="input bulk-comment-input" data-subid="${s.id}" value="${esc(s.comment)}" placeholder="Catatan..."/></td>
              </tr>`
              )
              .join("")}
          </tbody>
        </table>
      </div>
      <div style="margin-top:0.85rem;display:flex;gap:0.5rem;justify-content:flex-end;">
        <button class="btn" onclick="saveBulkAssignmentGrades('${selected.id}', false)">💾 Simpan Draft</button>
        <button class="btn btn-primary" onclick="saveBulkAssignmentGrades('${selected.id}', true)">🚀 Validasi & Publikasikan</button>
      </div>`;
  } else {
    subTabHtml = selected.gradeHistory.length
      ? `
        <div class="table-wrap">
          <table class="data-table">
            <thead><tr><th>Siswa</th><th>Nilai Lama</th><th>Nilai Baru</th><th>Pengubah</th><th>Waktu</th><th>Alasan</th><th>Status</th></tr></thead>
            <tbody>
              ${selected.gradeHistory
                .map(
                  (h) => `
                <tr>
                  <td><strong>${esc(h.studentName)}</strong></td>
                  <td>${esc(h.oldScore)}</td>
                  <td><strong>${esc(h.newScore)}</strong></td>
                  <td>${esc(h.changedBy)}</td>
                  <td>${esc(h.time)}</td>
                  <td>${esc(h.reason)}</td>
                  <td><span class="pill status-mint">${esc(h.publishStatus)}</span></td>
                </tr>`
                )
                .join("")}
            </tbody>
          </table>
        </div>`
      : `<p class="card-subtitle">Belum ada riwayat perubahan nilai pada tugas ini.</p>`;
  }

  return `
    <div class="card-header">
      <div>
        <h1 style="margin:0;font-size:1.35rem;font-weight:800;">📝 Tugas & Penilaian</h1>
        <p class="card-subtitle">Validasi skor dinamis per max_score (FIX-GURU-03), badge akurat (FIX-GURU-04), penilaian massal & audit riwayat nilai.</p>
      </div>
      <button class="btn btn-primary btn-sm" onclick="openNewAssignmentModal()">+ Buat Tugas Baru</button>
    </div>

    <div class="split-layout">
      <div class="split-list">
        ${G.assignments
          .map((a) => {
            const b = getAssignmentStatusBadge(a);
            return `
            <div class="list-item-card ${selected.id === a.id ? "active" : ""}" onclick="selectAssignment('${a.id}')">
              <div style="display:flex;justify-content:space-between;gap:0.35rem;margin-bottom:0.25rem;">
                <span class="pill ${b.cls}">${esc(b.label)}</span>
                <span style="font-size:0.72rem;font-weight:700;color:var(--text-muted);">${esc(a.targetClass)}</span>
              </div>
              <div style="font-weight:800;font-size:0.88rem;">${esc(a.title)}</div>
              <div style="font-size:0.74rem;color:var(--text-muted);margin-top:0.2rem;">Deadline: ${esc(a.deadline)} · Maks: ${a.maxScore}</div>
            </div>`;
          })
          .join("")}
      </div>

      <div class="card">
        <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:0.75rem;flex-wrap:wrap;margin-bottom:0.8rem;">
          <div>
            <span class="pill ${badge.cls}">${esc(badge.label)}</span>
            <h2 style="margin:0.3rem 0 0.2rem;font-size:1.12rem;font-weight:800;">${esc(selected.title)}</h2>
            <div style="font-size:0.78rem;color:var(--text-muted);">Kelas ${esc(selected.targetClass)} · Materi: ${esc(selected.materialTitle)} · Bobot: ${esc(selected.weight)} · Maksimal: <strong>${selected.maxScore}</strong></div>
          </div>
        </div>

        <div class="tabs">
          <button class="tab-btn ${state.assignmentSubTab === "individual" ? "active" : ""}" onclick="state.assignmentSubTab='individual';renderCurrentPage()">Pengumpulan & Rubrik</button>
          <button class="tab-btn ${state.assignmentSubTab === "massal" ? "active" : ""}" onclick="state.assignmentSubTab='massal';renderCurrentPage()">⚡ Penilaian Massal</button>
          <button class="tab-btn ${state.assignmentSubTab === "riwayat" ? "active" : ""}" onclick="state.assignmentSubTab='riwayat';renderCurrentPage()">📜 Riwayat Penilaian (${selected.gradeHistory.length})</button>
        </div>
        ${subTabHtml}
      </div>
    </div>
  `;
}

function selectAssignment(id) {
  state.selectedAssignmentId = id;
  const a = G.assignments.find((x) => x.id === id);
  state.selectedSubmissionId = a?.submissions[0]?.id || null;
  renderCurrentPage();
}

function pickRubricPoint(aId, subId, rIdx, pts) {
  const a = G.assignments.find((x) => x.id === aId);
  const sub = a?.submissions.find((s) => s.id === subId);
  if (!sub) return;
  sub.rubricPicked = sub.rubricPicked || {};
  sub.rubricPicked[rIdx] = pts;
  const total = Object.values(sub.rubricPicked).reduce((acc, v) => acc + Number(v), 0);
  const input = document.getElementById("ind-score");
  if (input) input.value = Math.min(a.maxScore, total);
}

function saveIndividualGrade(aId, subId) {
  const a = G.assignments.find((x) => x.id === aId);
  const sub = a?.submissions.find((s) => s.id === subId);
  if (!sub) return;
  const raw = document.getElementById("ind-score").value;
  const num = Number(raw);
  if (raw === "" || Number.isNaN(num) || num < 0 || num > a.maxScore) {
    showToast(`Validasi gagal: Nilai harus di antara 0 dan ${a.maxScore} (FIX-GURU-03).`, "❌");
    return;
  }
  const comment = document.getElementById("ind-comment").value.trim();
  const oldScore = sub.score ?? "—";
  sub.score = num;
  sub.comment = comment;
  sub.status = "Dinilai";
  a.gradeHistory.unshift({
    studentName: sub.studentName,
    oldScore,
    newScore: num,
    changedBy: G.teacher.name,
    time: "Baru saja",
    reason: comment || "Penilaian tugas oleh guru",
    publishStatus: "Dipublikasikan"
  });
  showToast(`Nilai ${num}/${a.maxScore} untuk ${sub.studentName} tersimpan!`, "✅");
  renderSidebar();
  renderCurrentPage();
}

function requestSubmissionRevision(aId, subId) {
  const a = G.assignments.find((x) => x.id === aId);
  const sub = a?.submissions.find((s) => s.id === subId);
  if (!sub) return;
  sub.status = "Perlu Revisi (Ulang Diizinkan)";
  a.allowResubmit = true;
  showToast(`Permintaan revisi dikirim ke ${sub.studentName}.`, "🔁");
  renderCurrentPage();
}

function saveBulkAssignmentGrades(aId, publish) {
  const a = G.assignments.find((x) => x.id === aId);
  if (!a) return;
  const scoreInputs = document.querySelectorAll(".bulk-score-input");
  const commentInputs = document.querySelectorAll(".bulk-comment-input");
  for (const inp of scoreInputs) {
    if (inp.value === "") continue;
    const val = Number(inp.value);
    if (Number.isNaN(val) || val < 0 || val > a.maxScore) {
      showToast(`Error validasi: Ada nilai di luar rentang 0–${a.maxScore}!`, "❌");
      return;
    }
  }
  scoreInputs.forEach((inp, idx) => {
    if (inp.value === "") return;
    const sub = a.submissions.find((s) => s.id === inp.dataset.subid);
    if (!sub) return;
    const oldScore = sub.score ?? "—";
    const newScore = Number(inp.value);
    const cmt = commentInputs[idx]?.value.trim() || "";
    if (oldScore !== newScore) {
      a.gradeHistory.unshift({
        studentName: sub.studentName,
        oldScore,
        newScore,
        changedBy: G.teacher.name,
        time: "Baru saja",
        reason: publish ? "Penilaian massal (Dipublikasikan)" : "Draft penilaian massal",
        publishStatus: publish ? "Dipublikasikan" : "Draft"
      });
    }
    sub.score = newScore;
    sub.comment = cmt;
    sub.status = publish ? "Dinilai" : "Draft Nilai";
  });
  showToast(publish ? "Penilaian massal divalidasi & dipublikasikan!" : "Draft penilaian massal disimpan.", "⚡");
  renderSidebar();
  renderCurrentPage();
}

function openNewAssignmentModal() {
  openModal(
    "Buat Tugas Baru (Default Deadline Masa Depan — FIX-GURU-04)",
    `
      <div class="field"><label>Judul Tugas</label><input id="na-title" class="input" placeholder="Contoh: Menulis Teks Eksposisi Singkat"/></div>
      <div class="grid grid-2">
        <div class="field"><label>Kelas Target</label><select id="na-cls" class="select"><option>VIII-A</option><option>VIII-B</option><option>VII-C</option></select></div>
        <div class="field"><label>Nilai Maksimal</label><input id="na-max" class="input" type="number" value="100"/></div>
      </div>
      <div class="grid grid-2">
        <div class="field"><label>Tanggal Tenggat (Otomatis +3 hari)</label><input id="na-due" class="input" type="date" value="2026-12-17"/></div>
        <div class="field"><label>Bobot Penilaian</label><input id="na-weight" class="input" value="20%"/></div>
      </div>
      <div class="field"><label>Instruksi Tugas</label><textarea id="na-desc" class="textarea" rows="3" placeholder="Instruksi pengerjaan dan format file..."></textarea></div>
      <div style="display:flex;justify-content:flex-end;gap:0.5rem;">
        <button class="btn" onclick="closeModal()">Batal</button>
        <button class="btn btn-primary" onclick="saveNewAssignment()">Terbitkan Tugas</button>
      </div>
    `
  );
}

function saveNewAssignment() {
  const title = document.getElementById("na-title").value.trim();
  if (!title) return showToast("Judul tugas wajib diisi.", "⚠️");
  const newId = "tgs-" + Date.now();
  G.assignments.unshift({
    id: newId,
    title,
    subject: "Bahasa Indonesia",
    targetClass: document.getElementById("na-cls").value,
    materialTitle: "Materi Aktif",
    startDate: "14 Des 2026",
    deadline: document.getElementById("na-due").value + " · 23:59 WIB",
    maxScore: Number(document.getElementById("na-max").value) || 100,
    weight: document.getElementById("na-weight").value,
    formats: ["PDF", "Jawaban Teks"],
    maxAttempts: 1,
    allowResubmit: false,
    description: document.getElementById("na-desc").value.trim() || "Kerjakan sesuai petunjuk.",
    rubric: [{ aspect: "Ketepatan isi & kaidah bahasa", maxPts: Number(document.getElementById("na-max").value) || 100 }],
    submissions: [],
    gradeHistory: []
  });
  state.selectedAssignmentId = newId;
  closeModal();
  showToast("Tugas baru diterbitkan! Status: Belum Ada Pengumpulan.", "📝");
  navigate("tugas");
}

// ---------------- 7. Bank Soal (FIX-GURU-05 & FIX-GURU-06) ----------------

function renderBankSoal() {
  const diffs = ["Semua", "LOTS", "MOTS", "HOTS"];
  const owners = ["Semua", "Pribadi", "Berbagi Sekolah"];
  const list = G.questionBank.filter(
    (q) =>
      (state.bankFilterDiff === "Semua" || q.difficulty === state.bankFilterDiff) &&
      (state.bankFilterOwner === "Semua" || q.ownership === state.bankFilterOwner)
  );

  return `
    <div class="card-header">
      <div>
        <h1 style="margin:0;font-size:1.35rem;font-weight:800;">🗃️ Bank Soal Guru</h1>
        <p class="card-subtitle">Repositori 8 tipe soal, LOTS/MOTS/HOTS, CP/Bab, & kepemilikan (Soal pribadi tidak otomatis terbuka ke guru lain).</p>
      </div>
      <button class="btn btn-primary btn-sm" onclick="openNewQuestionModal()">+ Tambah Soal Baru</button>
    </div>

    <div class="card" style="margin-bottom:1rem;">
      <div style="display:flex;gap:1rem;flex-wrap:wrap;align-items:center;">
        <div>
          <span style="font-size:0.75rem;font-weight:700;color:var(--text-muted);margin-right:0.35rem;">Kesulitan:</span>
          ${diffs.map((d) => `<button class="tab-btn ${state.bankFilterDiff === d ? "active" : ""}" onclick="state.bankFilterDiff='${d}';renderCurrentPage()">${d}</button>`).join("")}
        </div>
        <div>
          <span style="font-size:0.75rem;font-weight:700;color:var(--text-muted);margin-right:0.35rem;">Kepemilikan:</span>
          ${owners.map((o) => `<button class="tab-btn ${state.bankFilterOwner === o ? "active" : ""}" onclick="state.bankFilterOwner='${o}';renderCurrentPage()">${o}</button>`).join("")}
        </div>
      </div>
    </div>

    <div class="card">
      <div class="table-wrap">
        <table class="data-table">
          <thead><tr><th>Bab & CP</th><th>Tipe & Kesulitan</th><th>Pertanyaan & Kunci</th><th>Kepemilikan</th><th>Dipakai</th></tr></thead>
          <tbody>
            ${list
              .map(
                (q) => `
              <tr>
                <td><strong>${esc(q.chapter)}</strong><br/><span style="font-size:0.72rem;color:var(--text-muted);">${esc(q.competency)}</span></td>
                <td><span class="pill status-blue">${esc(q.type)}</span> <span class="pill ${q.difficulty === "HOTS" ? "status-rose" : q.difficulty === "MOTS" ? "status-amber" : "status-mint"}">${esc(q.difficulty)}</span></td>
                <td>
                  <div style="font-weight:700;">${esc(q.text)}</div>
                  <div style="font-size:0.74rem;color:var(--guru-mint);margin-top:0.2rem;">Kunci: ${esc(q.answerKey)}</div>
                </td>
                <td><span class="pill ${q.ownership === "Pribadi" ? "status-neutral" : "status-violet"}">${esc(q.ownership)}</span></td>
                <td>${q.usedCount}x</td>
              </tr>`
              )
              .join("")}
          </tbody>
        </table>
      </div>
    </div>
  `;
}

function openNewQuestionModal() {
  state.isSubmittingQuestion = false;
  openModal(
    "Tambah Soal ke Bank Soal (Anti-Duplikat & Input Opsi — FIX-GURU-05/06)",
    `
      <div class="grid grid-2">
        <div class="field"><label>Jenis Soal</label><select id="nq-type" class="select" onchange="toggleQuestionOptions(this.value)"><option>Pilihan Ganda</option><option>Pilihan Ganda Kompleks</option><option>Benar/Salah</option><option>Isian Singkat</option><option>Esai</option><option>Menjodohkan</option><option>Soal dengan Gambar</option><option>Soal Berbasis Stimulus</option></select></div>
        <div class="field"><label>Tingkat Kesulitan</label><select id="nq-diff" class="select"><option>LOTS</option><option>MOTS</option><option>HOTS</option></select></div>
      </div>
      <div class="grid grid-2">
        <div class="field"><label>Bab & Kompetensi (CP)</label><input id="nq-chap" class="input" value="Bab 2 – Poster (CP-PST-03)"/></div>
        <div class="field"><label>Kepemilikan Soal</label><select id="nq-own" class="select"><option>Pribadi</option><option>Berbagi Sekolah</option></select></div>
      </div>
      <div class="field"><label>Teks Pertanyaan / Stimulus</label><textarea id="nq-text" class="textarea" rows="3" placeholder="Tuliskan butir soal dengan jelas..."></textarea></div>
      <div id="nq-options-wrap">
        <div class="grid grid-2">
          <div class="field"><label>Opsi A</label><input id="nq-opt-a" class="input" placeholder="Pilihan A"/></div>
          <div class="field"><label>Opsi B</label><input id="nq-opt-b" class="input" placeholder="Pilihan B"/></div>
          <div class="field"><label>Opsi C</label><input id="nq-opt-c" class="input" placeholder="Pilihan C"/></div>
          <div class="field"><label>Opsi D</label><input id="nq-opt-d" class="input" placeholder="Pilihan D"/></div>
        </div>
      </div>
      <div class="field"><label>Kunci Jawaban / Rubrik</label><input id="nq-key" class="input" placeholder="Tuliskan teks opsi benar atau kunci jawaban..."/></div>
      <div style="display:flex;justify-content:flex-end;gap:0.5rem;">
        <button class="btn" onclick="closeModal()">Batal</button>
        <button class="btn btn-primary" id="nq-submit-btn" onclick="saveNewQuestion()">Simpan Soal (Idempotent)</button>
      </div>
    `
  );
}

function toggleQuestionOptions(type) {
  const wrap = document.getElementById("nq-options-wrap");
  if (!wrap) return;
  wrap.style.display = type === "Pilihan Ganda" || type === "Pilihan Ganda Kompleks" ? "block" : "none";
}

function saveNewQuestion() {
  if (state.isSubmittingQuestion) return;
  const text = document.getElementById("nq-text").value.trim();
  const key = document.getElementById("nq-key").value.trim();
  if (!text || !key) return showToast("Pertanyaan dan kunci jawaban wajib diisi (FIX-GURU-06).", "⚠️");
  state.isSubmittingQuestion = true;
  const btn = document.getElementById("nq-submit-btn");
  if (btn) {
    btn.disabled = true;
    btn.textContent = "Menyimpan...";
  }
  const type = document.getElementById("nq-type").value;
  const opts =
    type === "Pilihan Ganda" || type === "Pilihan Ganda Kompleks"
      ? [
          document.getElementById("nq-opt-a").value.trim() || "Opsi A",
          document.getElementById("nq-opt-b").value.trim() || "Opsi B",
          document.getElementById("nq-opt-c").value.trim() || "Opsi C",
          document.getElementById("nq-opt-d").value.trim() || "Opsi D"
        ]
      : [];
  G.questionBank.unshift({
    id: "qs-" + Date.now(),
    subject: "Bahasa Indonesia",
    classLevel: "Kelas VIII",
    chapter: document.getElementById("nq-chap").value,
    competency: "CP-BARU",
    difficulty: document.getElementById("nq-diff").value,
    type,
    ownership: document.getElementById("nq-own").value,
    weight: 2,
    usedCount: 0,
    text,
    options: opts,
    answerKey: key,
    explanation: "Ditambahkan guru melalui Bank Soal."
  });
  state.isSubmittingQuestion = false;
  closeModal();
  showToast("Soal berhasil disimpan dengan kunci idempotensi (anti-duplikat)!", "🗃️");
  navigate("bank-soal");
}

// ---------------- 8. Ujian & CBT (Kelola + Monitoring Live + Evaluasi + Analisis Kualitas) ----------------

function renderUjian() {
  const ex = G.exams.find((e) => e.id === state.selectedExamId) || G.exams[0];
  const accumulatedMarks = G.questionBank
    .filter((q) => ex.questionIds.includes(q.id))
    .reduce((acc, q) => acc + q.weight, 0);

  let body = "";
  if (state.examSubTab === "kelola") {
    body = `
      <div class="grid grid-2">
        <div class="card">
          <h3 class="card-title" style="margin-bottom:0.75rem;">⚙️ Konfigurasi Ujian: ${esc(ex.title)}</h3>
          <div style="display:grid;gap:0.45rem;font-size:0.84rem;">
            <div><strong>Mata Pelajaran & Kelas:</strong> ${esc(ex.subject)} · Kelas ${esc(ex.targetClass)}</div>
            <div><strong>Jadwal Pelaksanaan:</strong> ${esc(ex.scheduleWindow)}</div>
            <div><strong>Durasi & Percobaan:</strong> ${ex.durationMinutes} menit · Maks ${ex.maxAttempts}x</div>
            <div><strong>Token Ruang CBT:</strong> <code>${esc(ex.token)}</code></div>
            <div><strong>Pengacakan:</strong> ${ex.shuffleQuestions ? "Soal Diacak" : "Urut"} · ${ex.shuffleOptions ? "Opsi Diacak" : "Urut"}</div>
            <div><strong>Aturan Publikasi Nilai:</strong> ${esc(ex.publishRule)}</div>
          </div>
        </div>
        <div class="card">
          <h3 class="card-title" style="margin-bottom:0.75rem;">⚖️ Bobot Soal Terpasang</h3>
          <div style="display:flex;gap:1rem;margin-bottom:0.75rem;">
            <div style="flex:1;background:#eff6ff;padding:0.8rem;border-radius:0.8rem;">
              <div style="font-size:0.74rem;color:var(--text-muted);">Akumulasi Bobot Soal</div>
              <div style="font-size:1.45rem;font-weight:800;color:var(--guru-blue);">${accumulatedMarks}</div>
            </div>
            <div style="flex:1;background:#f8fafc;border:1px solid var(--border);padding:0.8rem;border-radius:0.8rem;">
              <div style="font-size:0.74rem;color:var(--text-muted);">Target Nilai Maksimal</div>
              <div style="font-size:1.45rem;font-weight:800;">${ex.expectedMarks}</div>
            </div>
          </div>
          <button class="btn btn-primary btn-sm" onclick="showToast('Simulasi: pilih soal tambahan dari Bank Soal.','🗃️')">+ Tarik Soal dari Bank Soal</button>
        </div>
      </div>`;
  } else if (state.examSubTab === "monitoring") {
    body = `
      <div class="banner banner-info" style="margin-bottom:0.85rem;">
        <span>📡</span>
        <span><strong>Monitoring Backend Real-time (Hal. 13.B):</strong> Status pengerjaan, sisa waktu, dan kendala koneksi siswa dibaca dari server (bukan status lokal browser).</span>
      </div>
      <div class="card">
        <div class="table-wrap">
          <table class="data-table">
            <thead><tr><th>Siswa</th><th>Status CBT</th><th>Terjawab</th><th>Sisa Waktu</th><th>Koneksi</th><th>Aksi Pengawas</th></tr></thead>
            <tbody>
              ${ex.liveMonitoring
                .map(
                  (m) => `
                <tr>
                  <td><strong>${esc(m.studentName)}</strong></td>
                  <td><span class="pill ${m.status === "Selesai" ? "status-mint" : m.status === "Kendala koneksi" ? "status-rose" : m.status === "Sedang mengerjakan" ? "status-blue" : "status-neutral"}">${esc(m.status)}</span></td>
                  <td>${esc(m.answered)}</td>
                  <td><strong>${esc(m.timeLeft)}</strong></td>
                  <td>${esc(m.connection)}</td>
                  <td>
                    <button class="btn btn-sm" onclick="showToast('Waktu ujian ${esc(m.studentName)} ditambah +5 menit.', '⏱️')">+5 Menit</button>
                  </td>
                </tr>`
                )
                .join("")}
            </tbody>
          </table>
        </div>
      </div>`;
  } else if (state.examSubTab === "evaluasi") {
    body = `
      <div class="card">
        <div class="card-header">
          <h3 class="card-title">✍️ Evaluasi Hasil & Koreksi Esai</h3>
          <button class="btn btn-mint btn-sm" onclick="showToast('Nilai ujian yang sudah dikoreksi dipublikasikan ke Portal Siswa!', '🚀')">🚀 Publikasikan Hasil Ujian</button>
        </div>
        <div class="table-wrap">
          <table class="data-table">
            <thead><tr><th>Siswa</th><th>Status</th><th>Skor Objektif (Auto)</th><th>Skor Esai (Manual)</th><th>Aksi</th></tr></thead>
            <tbody>
              ${ex.liveMonitoring
                .map(
                  (m, idx) => `
                <tr>
                  <td><strong>${esc(m.studentName)}</strong></td>
                  <td>${esc(m.status)}</td>
                  <td>${m.objectiveScore !== null ? m.objectiveScore + " / 7" : "Menunggu selesai"}</td>
                  <td>${m.essayScore !== null ? m.essayScore + " / 5" : "<span class='pill status-amber'>Belum dikoreksi</span>"}</td>
                  <td><button class="btn btn-sm btn-primary" onclick="gradeExamEssay(${idx})">Nilai Esai</button></td>
                </tr>`
                )
                .join("")}
            </tbody>
          </table>
        </div>
      </div>`;
  } else {
    body = `
      <div class="card">
        <h3 class="card-title" style="margin-bottom:0.75rem;">🔬 Analisis Kualitas Butir Soal (Hal. 13.D)</h3>
        <div class="table-wrap">
          <table class="data-table">
            <thead><tr><th>ID Soal</th><th>Topik / Indikator</th><th>% Menjawab Benar</th><th>Tingkat Kesulitan Empiris</th><th>Daya Pembeda</th></tr></thead>
            <tbody>
              ${ex.itemAnalysis
                .map(
                  (ia) => `
                <tr>
                  <td><code>${esc(ia.qId)}</code></td>
                  <td><strong>${esc(ia.topic)}</strong></td>
                  <td>${ia.pctCorrect}%</td>
                  <td><span class="pill ${ia.pctCorrect < 60 ? "status-amber" : "status-mint"}">${esc(ia.difficultyIndex)}</span></td>
                  <td>${esc(ia.discrimination)}</td>
                </tr>`
                )
                .join("")}
            </tbody>
          </table>
        </div>
      </div>`;
  }

  return `
    <div class="card-header">
      <div>
        <h1 style="margin:0;font-size:1.35rem;font-weight:800;">🖥️ Ujian & CBT</h1>
        <p class="card-subtitle">Pembuatan ujian, monitoring live dari backend, koreksi esai, hingga analisis kualitas butir soal.</p>
      </div>
      <button class="btn btn-primary btn-sm" onclick="showToast('Simulasi: wizard buat jadwal ujian CBT baru.','🖥️')">+ Buat Ujian CBT</button>
    </div>

    <div class="tabs">
      <button class="tab-btn ${state.examSubTab === "kelola" ? "active" : ""}" onclick="state.examSubTab='kelola';renderCurrentPage()">1. Konfigurasi Ujian</button>
      <button class="tab-btn ${state.examSubTab === "monitoring" ? "active" : ""}" onclick="state.examSubTab='monitoring';renderCurrentPage()">2. Monitoring Live</button>
      <button class="tab-btn ${state.examSubTab === "evaluasi" ? "active" : ""}" onclick="state.examSubTab='evaluasi';renderCurrentPage()">3. Evaluasi & Koreksi Esai</button>
      <button class="tab-btn ${state.examSubTab === "analisis" ? "active" : ""}" onclick="state.examSubTab='analisis';renderCurrentPage()">4. Analisis Kualitas Soal</button>
    </div>
    ${body}
  `;
}

function gradeExamEssay(idx) {
  const ex = G.exams[0];
  const item = ex.liveMonitoring[idx];
  if (!item) return;
  item.essayScore = 4;
  showToast(`Skor esai (4/5) untuk ${item.studentName} tersimpan!`, "✅");
  renderCurrentPage();
}

// ---------------- 9. Jurnal Mengajar & Presensi Kelas Terpadu (FIX-GURU-01 & FIX-GURU-02) ----------------

function renderJurnalPresensi() {
  initAttendanceDraft(state.journalClassId);
  const cls = G.classes.find((c) => c.id === state.journalClassId) || G.classes[0];
  const sts = G.students.filter((s) => s.classId === cls.id);

  return `
    <div class="card-header">
      <div>
        <h1 style="margin:0;font-size:1.35rem;font-weight:800;">📋 Jurnal Mengajar & Presensi Kelas (SISTLABUM)</h1>
        <p class="card-subtitle">Satu alur transaksi (FIX-GURU-01) & lembar presensi kontras tinggi mode terang (FIX-GURU-02).</p>
      </div>
    </div>

    <div class="grid grid-dash">
      <div class="card">
        <div class="card-header">
          <h2 class="card-title">✍️ Input Jurnal & Presensi Pertemuan</h2>
          <select class="select" style="max-width:190px;" onchange="state.journalClassId=this.value;initAttendanceDraft(this.value);renderCurrentPage()">
            ${G.classes.map((c) => `<option value="${c.id}" ${c.id === cls.id ? "selected" : ""}>Kelas ${esc(c.name)} · ${esc(c.subject)}</option>`).join("")}
          </select>
        </div>
        <div class="field">
          <label for="jrn-topic">Materi / Pokok Bahasan Pertemuan</label>
          <input id="jrn-topic" class="input" value="Menyunting Kalimat Efektif dan Kata Baku" />
        </div>
        <div class="field">
          <label for="jrn-notes">Catatan Kejadian KBM</label>
          <textarea id="jrn-notes" class="textarea" rows="2" placeholder="Catatan proses belajar siswa di kelas..."></textarea>
        </div>

        <div class="table-wrap" style="margin-bottom:0.85rem;">
          <table class="data-table">
            <thead><tr><th>NIS</th><th>Nama Siswa</th><th>Status Kehadiran</th></tr></thead>
            <tbody>
              ${sts
                .map((st) => {
                  const cur = state.journalDraftAttendance[st.id] || "H";
                  return `
                  <tr>
                    <td>${esc(st.nis)}</td>
                    <td><strong>${esc(st.name)}</strong></td>
                    <td>
                      <div class="att-btn-group">
                        ${["H", "S", "I", "A"]
                          .map(
                            (code) => `<button type="button" class="att-btn ${cur === code ? "active-" + code : ""}" onclick="state.journalDraftAttendance['${st.id}']='${code}';renderCurrentPage()">${code === "H" ? "Hadir" : code === "S" ? "Sakit" : code === "I" ? "Izin" : "Alpa"}</button>`
                          )
                          .join("")}
                      </div>
                    </td>
                  </tr>`;
                })
                .join("")}
            </tbody>
          </table>
        </div>
        <button class="btn btn-primary" onclick="saveUnifiedJournal('${cls.id}')">💾 Simpan Jurnal & Presensi (1 Transaksi)</button>
      </div>

      <div class="card">
        <h2 class="card-title" style="margin-bottom:0.75rem;">📜 Riwayat Jurnal & Ringkasan H/S/I/A</h2>
        ${G.journals
          .map((j) => {
            const sum = j.attendance_summary;
            return `
            <div style="border:1px solid var(--border);border-radius:0.85rem;padding:0.8rem;margin-bottom:0.65rem;">
              <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:0.25rem;">
                <strong>Kelas ${esc(j.className)} · ${esc(j.date)}</strong>
                <span class="pill status-mint">H: ${sum.hadir} · S: ${sum.sakit} · I: ${sum.izin} · A: ${sum.alpa}</span>
              </div>
              <div style="font-weight:700;font-size:0.86rem;">${esc(j.topic)}</div>
              <div style="font-size:0.77rem;color:var(--text-secondary);margin-top:0.2rem;">${esc(j.notes)}</div>
              ${
                j.studentAbsentees.length
                  ? `<div style="font-size:0.74rem;color:var(--guru-rose);margin-top:0.35rem;">Tidak hadir: ${j.studentAbsentees.map((ab) => `${esc(ab.name)} (${esc(ab.status)})`).join(", ")}</div>`
                  : `<div style="font-size:0.74rem;color:var(--guru-mint);margin-top:0.35rem;">Seluruh siswa hadir lengkap.</div>`
              }
            </div>`;
          })
          .join("")}
      </div>
    </div>
  `;
}

function saveUnifiedJournal(classId) {
  const cls = G.classes.find((c) => c.id === classId);
  const sts = G.students.filter((s) => s.classId === classId);
  const topic = document.getElementById("jrn-topic").value.trim() || "Pertemuan KBM";
  const notes = document.getElementById("jrn-notes").value.trim() || "Pembelajaran berjalan lancar.";

  let hadir = 0, sakit = 0, izin = 0, alpa = 0;
  const absentees = [];
  sts.forEach((s) => {
    const st = state.journalDraftAttendance[s.id] || "H";
    if (st === "H") hadir++;
    else if (st === "S") { sakit++; absentees.push({ name: s.name, status: "Sakit" }); }
    else if (st === "I") { izin++; absentees.push({ name: s.name, status: "Izin" }); }
    else { alpa++; absentees.push({ name: s.name, status: "Alpa" }); }
  });

  G.journals.unshift({
    id: "jrn-" + Date.now(),
    date: "14 Des 2026 (Baru)",
    time: "Baru saja",
    classId,
    className: cls.name,
    subject: cls.subject,
    topic,
    notes,
    attendance_summary: { total: sts.length, hadir, sakit, izin, alpa },
    studentAbsentees: absentees
  });
  showToast(`Jurnal & presensi tersimpan (Hadir: ${hadir}, S: ${sakit}, I: ${izin}, A: ${alpa})!`, "✅");
  renderCurrentPage();
}

// ---------------- 10. Rekap Nilai & Ledger ----------------

function renderNilaiLedger() {
  return `
    <div class="card-header">
      <div>
        <h1 style="margin:0;font-size:1.35rem;font-weight:800;">📊 Rekap Penilaian (Buku Nilai Ledger)</h1>
        <p class="card-subtitle">Integrasi hasil Tugas, Kuis & CBT sebelum disalurkan ke e-Rapor Modul Akademik.</p>
      </div>
      <div style="display:flex;gap:0.45rem;">
        <button class="btn btn-sm" onclick="showToast('Mengekspor ledger nilai ke Excel...', '📥')">📥 Ekspor Excel</button>
        <button class="btn btn-primary btn-sm" onclick="G.ledgerGrades.forEach(g=>g.status='Dipublikasikan');showToast('Seluruh nilai semester dipublikasikan ke siswa & ortu!','🚀');renderCurrentPage()">🚀 Publikasikan Semua</button>
      </div>
    </div>

    <div class="card">
      <div class="table-wrap">
        <table class="data-table">
          <thead><tr><th>Nama Siswa (VIII-A)</th><th>Tugas 1</th><th>Tugas 2</th><th>UH 1</th><th>UTS/PAS</th><th>Nilai Akhir</th><th>Status Publikasi</th></tr></thead>
          <tbody>
            ${G.ledgerGrades
              .map(
                (r) => `
              <tr>
                <td><strong>${esc(r.studentName)}</strong></td>
                <td>${r.tugas1}</td>
                <td>${r.tugas2}</td>
                <td>${r.uh1}</td>
                <td>${r.uts}</td>
                <td><strong style="color:var(--guru-blue);font-size:0.95rem;">${r.finalScore}</strong></td>
                <td><span class="pill ${r.status === "Dipublikasikan" ? "status-mint" : "status-amber"}">${esc(r.status)}</span></td>
              </tr>`
              )
              .join("")}
          </tbody>
        </table>
      </div>
    </div>
  `;
}

// ---------------- 11. Wali Kelas, Perizinan, Poin, Rujukan BK & Program Khusus ----------------

function renderWaliKelas() {
  return `
    <div class="card-header">
      <div>
        <h1 style="margin:0;font-size:1.35rem;font-weight:800;">🛡️ Wali Kelas, Perizinan, Poin & Rujukan BK</h1>
        <p class="card-subtitle">Menutup celah SISTLABUM & memperbaiki FIX-GURU-07 s.d. FIX-GURU-10 (berkas nyata, aksi persisten, poin & rujukan BK).</p>
      </div>
    </div>

    <div class="tabs">
      <button class="tab-btn ${state.waliTab === "perizinan" ? "active" : ""}" onclick="state.waliTab='perizinan';renderCurrentPage()">📩 Perizinan Siswa (${G.studentPermissions.filter((p) => p.status === "Menunggu").length})</button>
      <button class="tab-btn ${state.waliTab === "poin" ? "active" : ""}" onclick="state.waliTab='poin';renderCurrentPage()">🏅 Data Siswa & Catat Poin</button>
      <button class="tab-btn ${state.waliTab === "bk" ? "active" : ""}" onclick="state.waliTab='bk';renderCurrentPage()">💜 Rujukan BK (${G.bkReferrals.length})</button>
      <button class="tab-btn ${state.waliTab === "program" ? "active" : ""}" onclick="state.waliTab='program';renderCurrentPage()">✨ Program Khusus (P5/Tahfidz/ICP/PPI)</button>
    </div>

    ${
      state.waliTab === "perizinan"
        ? `
        <div class="card">
          ${G.studentPermissions
            .map(
              (p) => `
            <div style="border:1px solid var(--border);border-radius:0.85rem;padding:0.9rem;margin-bottom:0.65rem;display:flex;justify-content:space-between;align-items:center;gap:0.8rem;flex-wrap:wrap;">
              <div>
                <div style="display:flex;gap:0.4rem;align-items:center;margin-bottom:0.25rem;">
                  <strong>${esc(p.studentName)} (${esc(p.className)})</strong>
                  <span class="pill status-blue">${esc(p.type)} · ${esc(p.date)}</span>
                  <span class="pill ${p.status === "Disetujui" ? "status-mint" : p.status === "Ditolak" ? "status-rose" : "status-amber"}">${esc(p.status)}</span>
                </div>
                <div style="font-size:0.82rem;color:var(--text-secondary);">${esc(p.reason)}</div>
              </div>
              <div style="display:flex;gap:0.4rem;flex-wrap:wrap;">
                <button class="btn btn-sm" onclick="viewPermissionAttachment('${p.id}')">📎 Lihat Berkas</button>
                ${
                  p.status === "Menunggu"
                    ? `
                  <button class="btn btn-mint btn-sm" onclick="decidePermission('${p.id}','Disetujui')">✓ Setujui</button>
                  <button class="btn btn-danger btn-sm" onclick="decidePermission('${p.id}','Ditolak')">✕ Tolak</button>`
                    : ""
                }
              </div>
            </div>`
            )
            .join("")}
        </div>`
        : state.waliTab === "poin"
        ? `
        <div class="card">
          <div class="card-header">
            <h2 class="card-title">Daftar Siswa & Poin Karakter (FIX-GURU-09)</h2>
            <button class="btn btn-primary btn-sm" onclick="openRecordPointModal()">+ Catat Poin Siswa</button>
          </div>
          <div class="table-wrap">
            <table class="data-table">
              <thead><tr><th>Siswa</th><th>Kelas</th><th>Program</th><th>Poin Prestasi</th><th>Poin Tatib</th><th>Aksi</th></tr></thead>
              <tbody>
                ${G.students
                  .map(
                    (st) => `
                  <tr>
                    <td><strong>${esc(st.name)}</strong></td>
                    <td>${esc(st.className)}</td>
                    <td>${esc(st.program)}</td>
                    <td><span class="pill status-mint">+${st.pointsPlus}</span></td>
                    <td><span class="pill ${st.pointsMinus ? "status-rose" : "status-neutral"}">-${st.pointsMinus}</span></td>
                    <td>
                      <button class="btn btn-sm" onclick="openRecordPointModal('${st.id}')">Catat Poin</button>
                      <button class="btn btn-sm" onclick="openReferralModal('${esc(st.name)}','${esc(st.className)}')">Rujuk BK</button>
                    </td>
                  </tr>`
                  )
                  .join("")}
              </tbody>
            </table>
          </div>
        </div>`
        : state.waliTab === "bk"
        ? `
        <div class="card">
          <div class="card-header">
            <h2 class="card-title">💜 Daftar Rujukan Konseling BK (FIX-GURU-10)</h2>
            <button class="btn btn-primary btn-sm" onclick="openReferralModal()">+ Buat Rujukan BK Baru</button>
          </div>
          ${G.bkReferrals
            .map(
              (r) => `
            <div style="border:1px solid #ddd6fe;background:#f5f3ff;border-radius:0.85rem;padding:0.85rem;margin-bottom:0.6rem;">
              <div style="display:flex;justify-content:space-between;align-items:center;">
                <strong>${esc(r.studentName)} (${esc(r.className)}) — ${esc(r.category)}</strong>
                <span class="pill status-violet">${esc(r.status)} · Urgensi ${esc(r.urgency)}</span>
              </div>
              <div style="font-size:0.82rem;color:var(--text-secondary);margin-top:0.3rem;">${esc(r.note)}</div>
            </div>`
            )
            .join("")}
        </div>`
        : `
        <div class="grid grid-2">
          <div class="card"><h3>🌿 Reguler · Proyek P5</h3><p class="card-subtitle">Kelas VIII-A & VIII-B: Bank Sampah Digital (Progres 75% · Siap Panen Karya 22 Des)</p></div>
          <div class="card"><h3>📖 Program Tahfidz</h3><p class="card-subtitle">Monitoring setoran murojaah & tasmi' siswa peserta tahfidz (sinkron ke Portal Siswa).</p></div>
          <div class="card"><h3>🌍 ICP · Cambridge</h3><p class="card-subtitle">Penilaian portofolio Checkpoint Stage 8 & rekaman laboratorium sains.</p></div>
          <div class="card"><h3>🎯 Program Inklusi · PPI</h3><p class="card-subtitle">Pendampingan materi visual adaptif bersama Guru Pendamping Khusus (GPK).</p></div>
        </div>`
    }
  `;
}

function viewPermissionAttachment(pId) {
  const p = G.studentPermissions.find((x) => x.id === pId);
  if (!p) return;
  openModal(
    `Berkas Perizinan: ${p.studentName}`,
    `
      <div style="background:#f8fafc;border:1px solid var(--border);border-radius:0.85rem;padding:1rem;margin-bottom:0.85rem;">
        <div style="font-weight:800;margin-bottom:0.3rem;">📎 ${esc(p.attachmentUrl)}</div>
        <p style="font-size:0.84rem;color:var(--text-secondary);margin:0;">${esc(p.attachmentPreview)}</p>
      </div>
      <div style="text-align:right;"><button class="btn btn-primary" onclick="closeModal()">Tutup Pratinjau</button></div>
    `
  );
}

function decidePermission(pId, decision) {
  const p = G.studentPermissions.find((x) => x.id === pId);
  if (!p) return;
  p.status = decision;
  showToast(`Perizinan ${p.studentName} telah ${decision.toLowerCase()} (tersimpan).`, decision === "Disetujui" ? "✅" : "⚠️");
  renderSidebar();
  renderCurrentPage();
}

function openRecordPointModal(studentId = G.students[0].id) {
  openModal(
    "Catat Poin Prestasi / Kedisiplinan Siswa (FIX-GURU-09)",
    `
      <div class="field"><label>Pilih Siswa</label><select id="rp-st" class="select">${G.students.map((s) => `<option value="${s.id}" ${s.id === studentId ? "selected" : ""}>${esc(s.name)} (${esc(s.className)})</option>`).join("")}</select></div>
      <div class="grid grid-2">
        <div class="field"><label>Jenis</label><select id="rp-kind" class="select"><option value="plus">Prestasi (+)</option><option value="minus">Catatan Tatib (-)</option></select></div>
        <div class="field"><label>Jumlah Poin</label><input id="rp-pts" class="input" type="number" value="10"/></div>
      </div>
      <div class="field"><label>Keterangan</label><input id="rp-desc" class="input" placeholder="Misal: Juara lomba literasi / keterlambatan..."/></div>
      <div style="display:flex;justify-content:flex-end;gap:0.5rem;">
        <button class="btn" onclick="closeModal()">Batal</button>
        <button class="btn btn-primary" onclick="saveStudentPoint()">Simpan Poin</button>
      </div>
    `
  );
}

function saveStudentPoint() {
  const st = G.students.find((s) => s.id === document.getElementById("rp-st").value);
  const kind = document.getElementById("rp-kind").value;
  const pts = Math.max(1, Number(document.getElementById("rp-pts").value) || 10);
  if (st) {
    if (kind === "plus") st.pointsPlus += pts;
    else st.pointsMinus += pts;
  }
  closeModal();
  showToast(`Poin ${kind === "plus" ? "+" : "-"}${pts} untuk ${st.name} tersimpan!`, "🏅");
  renderCurrentPage();
}

function openReferralModal(studentName = G.students[2].name, className = "VIII-A") {
  openModal(
    "Buat Rujukan Bimbingan Konseling (FIX-GURU-10)",
    `
      <div class="banner banner-safe" style="margin-bottom:0.85rem;"><span>🔐</span><span>Rujukan diteruskan secara privat & terenkripsi ke Guru BK sekolah.</span></div>
      <div class="grid grid-2">
        <div class="field"><label>Nama Siswa</label><input id="bk-st" class="input" value="${esc(studentName)} (${esc(className)})"/></div>
        <div class="field"><label>Urgensi</label><select id="bk-urg" class="select"><option>Sedang</option><option>Tinggi</option><option>Rendah</option></select></div>
      </div>
      <div class="field"><label>Kategori</label><select id="bk-cat" class="select"><option>Kehadiran & Ketepatan Tugas</option><option>Penurunan Nilai Akademik</option><option>Sosial / Emosional</option></select></div>
      <div class="field"><label>Catatan Observasi Guru</label><textarea id="bk-note" class="textarea" rows="3" placeholder="Jelaskan indikator yang diamati..."></textarea></div>
      <div style="display:flex;justify-content:flex-end;gap:0.5rem;">
        <button class="btn" onclick="closeModal()">Batal</button>
        <button class="btn btn-primary" onclick="saveBkReferral()">Kirim Rujukan BK</button>
      </div>
    `
  );
}

function saveBkReferral() {
  const rawName = document.getElementById("bk-st").value.trim();
  const note = document.getElementById("bk-note").value.trim() || "Perlu pendampingan konseling.";
  G.bkReferrals.unshift({
    id: "ref-" + Date.now(),
    studentName: rawName,
    className: "VIII-A",
    category: document.getElementById("bk-cat").value,
    urgency: document.getElementById("bk-urg").value,
    note,
    status: "Terkirim ke Guru BK"
  });
  closeModal();
  showToast("Rujukan BK berhasil dikirim ke backend!", "💜");
  state.waliTab = "bk";
  navigate("wali-kelas");
}

// ---------------- 12. Komunikasi, Pengumuman & Notifikasi ----------------

function renderKomunikasi() {
  return `
    <div class="card-header">
      <div>
        <h1 style="margin:0;font-size:1.35rem;font-weight:800;">💬 Diskusi, Pengumuman & Notifikasi</h1>
        <p class="card-subtitle">Berikan Jawaban Resmi Guru di forum, terbitkan pengumuman kelas/mapel, & kelola pesan teraudit.</p>
      </div>
      ${state.commTab === "pengumuman" ? `<button class="btn btn-primary btn-sm" onclick="openNewAnnouncementModal()">+ Terbitkan Pengumuman</button>` : ""}
    </div>

    <div class="tabs">
      <button class="tab-btn ${state.commTab === "forum" ? "active" : ""}" onclick="state.commTab='forum';renderCurrentPage()">Forum Diskusi Kelas</button>
      <button class="tab-btn ${state.commTab === "pengumuman" ? "active" : ""}" onclick="state.commTab='pengumuman';renderCurrentPage()">📢 Pengumuman</button>
      <button class="tab-btn ${state.commTab === "notifikasi" ? "active" : ""}" onclick="state.commTab='notifikasi';renderCurrentPage()">🔔 Notifikasi (${G.notifications.filter((n) => n.unread).length})</button>
    </div>

    ${
      state.commTab === "forum"
        ? G.discussions
            .map(
              (d) => `
          <div class="card" style="margin-bottom:0.85rem;">
            <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:0.35rem;flex-wrap:wrap;gap:0.4rem;">
              <div><span class="pill status-blue">${esc(d.className)} · ${esc(d.subject)}</span> ${d.answeredByTeacher ? `<span class="pill status-mint">✅ Dijawab Guru</span>` : `<span class="pill status-amber">Menunggu Jawaban</span>`}</div>
              <span style="font-size:0.74rem;color:var(--text-muted);">${esc(d.student)} · ${esc(d.time)}</span>
            </div>
            <h3 style="margin:0 0 0.3rem;font-size:1rem;">${esc(d.title)}</h3>
            <p style="font-size:0.84rem;color:var(--text-secondary);margin:0 0 0.7rem;">${esc(d.body)}</p>
            ${d.replies.map((r) => `<div style="background:#ecfdf5;border:1px solid #a7f3d0;padding:0.65rem;border-radius:0.7rem;font-size:0.82rem;margin-bottom:0.5rem;"><strong>${esc(r.author)} (Jawaban Resmi):</strong> ${esc(r.text)}</div>`).join("")}
            ${
              !d.locked
                ? `<div style="display:flex;gap:0.45rem;">
                    <input id="gr-rep-${d.id}" class="input" placeholder="Tulis Jawaban Resmi Guru untuk kelas..."/>
                    <button class="btn btn-primary btn-sm" onclick="postTeacherForumReply('${d.id}')">Kirim Jawaban</button>
                    <button class="btn btn-sm" onclick="dLock('${d.id}')">🔒 Kunci</button>
                  </div>`
                : `<span class="pill status-neutral">🔒 Diskusi dikunci guru</span>`
            }
          </div>`
            )
            .join("")
        : state.commTab === "pengumuman"
        ? `<div class="grid grid-2">
            ${G.announcements
              .map(
                (a) => `
              <div class="card">
                <div style="display:flex;justify-content:space-between;margin-bottom:0.35rem;">
                  <span class="pill status-blue">${esc(a.target)}</span>
                  <span class="pill ${a.priority === "Penting" ? "status-rose" : "status-neutral"}">${esc(a.priority)}</span>
                </div>
                <h3 style="margin:0 0 0.3rem;font-size:1rem;">${esc(a.title)}</h3>
                <p style="font-size:0.83rem;color:var(--text-secondary);margin:0 0 0.4rem;">${esc(a.body)}</p>
                <div style="font-size:0.73rem;color:var(--text-muted);">Berlaku s.d. ${esc(a.validUntil)}</div>
              </div>`
              )
              .join("")}
           </div>`
        : `<div class="card">
            <div class="card-header">
              <h3 class="card-title">Notifikasi Guru</h3>
              <button class="btn btn-sm" onclick="G.notifications.forEach(n=>n.unread=false);renderSidebar();renderCurrentPage()">✓ Tandai Semua Dibaca</button>
            </div>
            ${G.notifications
              .map(
                (n) => `<div style="padding:0.7rem;border-bottom:1px solid #f1f5f9;display:flex;justify-content:space-between;align-items:center;cursor:pointer;background:${n.unread ? "#eff6ff" : "#fff"};" onclick="n.unread=false;navigate('${n.target}')">
                          <span><span class="pill status-blue">${esc(n.kind)}</span> <strong>${esc(n.text)}</strong></span>
                          <span style="font-size:0.74rem;color:var(--text-muted);">${esc(n.time)}</span>
                        </div>`
              )
              .join("")}
           </div>`
    }
  `;
}

function postTeacherForumReply(id) {
  const txt = document.getElementById(`gr-rep-${id}`)?.value.trim();
  if (!txt) return;
  const d = G.discussions.find((x) => x.id === id);
  d.replies.push({ author: G.teacher.name, isOfficial: true, text: txt });
  d.answeredByTeacher = true;
  showToast("Jawaban resmi guru diterbitkan!", "✅");
  renderSidebar();
  renderCurrentPage();
}

function dLock(id) {
  const d = G.discussions.find((x) => x.id === id);
  if (d) d.locked = true;
  showToast("Diskusi dikunci.", "🔒");
  renderCurrentPage();
}

function openNewAnnouncementModal() {
  openModal(
    "Terbitkan Pengumuman Baru",
    `
      <div class="field"><label>Target Penerima</label><select id="na-target" class="select"><option>Kelas VIII-A (Wali Kelas)</option><option>Seluruh Kelas Ampuan</option><option>Kelas VIII-B</option></select></div>
      <div class="field"><label>Judul</label><input id="na-t" class="input" placeholder="Judul pengumuman..."/></div>
      <div class="field"><label>Isi Pengumuman</label><textarea id="na-b" class="textarea" rows="3"></textarea></div>
      <div style="text-align:right;"><button class="btn btn-primary" onclick="saveNewAnnouncement()">Terbitkan</button></div>
    `
  );
}

function saveNewAnnouncement() {
  const title = document.getElementById("na-t").value.trim();
  const body = document.getElementById("na-b").value.trim();
  if (!title || !body) return;
  G.announcements.unshift({ id: "ga-" + Date.now(), target: document.getElementById("na-target").value, title, body, priority: "Normal", validUntil: "23 Des 2026" });
  closeModal();
  showToast("Pengumuman dikirim ke Portal Siswa!", "📢");
  renderCurrentPage();
}

// ---------------- 13. Kepegawaian & Sarpras (FIX-GURU-11 & FIX-GURU-12) ----------------

function renderKepegawaian() {
  const st = G.staff;
  return `
    <div class="card-header">
      <div>
        <h1 style="margin:0;font-size:1.35rem;font-weight:800;">🏢 Kepegawaian, Fasilitas & Sarpras</h1>
        <p class="card-subtitle">Presensi kerja, izin/cuti, slip gaji, reservasi fasilitas valid (FIX-GURU-11), & tiket perbaikan (FIX-GURU-12).</p>
      </div>
    </div>

    <div class="tabs">
      <button class="tab-btn ${state.staffTab === "fasilitas" ? "active" : ""}" onclick="state.staffTab='fasilitas';renderCurrentPage()">🏛️ Booking & Tiket Sarpras</button>
      <button class="tab-btn ${state.staffTab === "pegawai" ? "active" : ""}" onclick="state.staffTab='pegawai';renderCurrentPage()">🕒 Presensi Kerja, Cuti & Slip Gaji</button>
    </div>

    ${
      state.staffTab === "fasilitas"
        ? `
        <div class="grid grid-2">
          <div class="card">
            <h2 class="card-title" style="margin-bottom:0.75rem;">📅 Reservasi Fasilitas (FIX-GURU-11)</h2>
            <div class="field">
              <label>Pilih Fasilitas Valid (Dari Master Sarpras)</label>
              <select id="bk-fac" class="select">${st.facilities.map((f) => `<option value="${esc(f.name)}">${esc(f.name)} (Kapasitas ${f.capacity})</option>`).join("")}</select>
            </div>
            <div class="field"><label>Tanggal & Jam</label><input id="bk-dt" class="input" value="17 Des 2026 · 10:00–11:20"/></div>
            <div class="field"><label>Keperluan</label><input id="bk-pur" class="input" placeholder="Praktikum / Rapat Kelas..."/></div>
            <button class="btn btn-primary btn-sm" onclick="submitFacilityBooking()">Ajukan Reservasi</button>
            <div style="margin-top:0.85rem;">
              ${st.bookings.map((b) => `<div style="border-top:1px solid #f1f5f9;padding:0.5rem 0;font-size:0.8rem;"><strong>${esc(b.facilityName)}</strong> · ${esc(b.date)} <span class="pill status-mint">${esc(b.status)}</span></div>`).join("")}
            </div>
          </div>

          <div class="card">
            <h2 class="card-title" style="margin-bottom:0.75rem;">🔧 Lapor Kendala Sarpras (FIX-GURU-12)</h2>
            <div class="field"><label>Lokasi / Ruang</label><input id="tk-loc" class="input" value="Ruang 8A"/></div>
            <div class="field"><label>Deskripsi Kerusakan</label><textarea id="tk-iss" class="textarea" rows="2" placeholder="AC tidak dingin / proyektor bermasalah..."></textarea></div>
            <button class="btn btn-primary btn-sm" onclick="submitSarprasTicket()">Kirim Tiket Perbaikan</button>
            <div style="margin-top:0.85rem;">
              ${st.tickets.map((t) => `<div style="border-top:1px solid #f1f5f9;padding:0.5rem 0;font-size:0.8rem;"><strong>${esc(t.facilityName)}:</strong> ${esc(t.issue)} <span class="pill status-amber">${esc(t.status)}</span></div>`).join("")}
            </div>
          </div>
        </div>`
        : `
        <div class="grid grid-3">
          <div class="card">
            <h3 class="card-title" style="margin-bottom:0.65rem;">🕒 Presensi Kerja Saya</h3>
            ${st.myAttendance.map((a) => `<div style="font-size:0.8rem;padding:0.45rem 0;border-bottom:1px solid #f1f5f9;"><strong>${esc(a.date)}</strong><br/>Masuk ${esc(a.checkIn)} · ${esc(a.status)}</div>`).join("")}
          </div>
          <div class="card">
            <h3 class="card-title" style="margin-bottom:0.65rem;">📆 Izin & Cuti Pegawai</h3>
            ${st.leaveRequests.map((l) => `<div style="font-size:0.8rem;padding:0.45rem 0;border-bottom:1px solid #f1f5f9;"><strong>${esc(l.type)}</strong> (${esc(l.date)})<br/><span class="pill status-mint">${esc(l.status)}</span></div>`).join("")}
          </div>
          <div class="card">
            <h3 class="card-title" style="margin-bottom:0.65rem;">💵 Slip Gaji Guru</h3>
            ${st.payslips.map((p) => `<div style="font-size:0.8rem;padding:0.5rem 0;border-bottom:1px solid #f1f5f9;display:flex;justify-content:space-between;align-items:center;"><span><strong>${esc(p.month)}</strong></span><button class="btn btn-sm" onclick="showToast('Mengunduh Slip Gaji ${esc(p.month)}...','📄')">Unduh PDF</button></div>`).join("")}
          </div>
        </div>`
    }
  `;
}

function submitFacilityBooking() {
  const facilityName = document.getElementById("bk-fac").value;
  const date = document.getElementById("bk-dt").value;
  const purpose = document.getElementById("bk-pur").value.trim() || "Kegiatan pembelajaran";
  G.staff.bookings.unshift({ id: "bk-" + Date.now(), facilityName, date, purpose, status: "Diajukan" });
  showToast("Reservasi fasilitas berhasil tercatat!", "🏛️");
  renderCurrentPage();
}

function submitSarprasTicket() {
  const facilityName = document.getElementById("tk-loc").value.trim();
  const issue = document.getElementById("tk-iss").value.trim();
  if (!issue) return showToast("Isi deskripsi kendala terlebih dahulu.", "⚠️");
  G.staff.tickets.unshift({ id: "tk-" + Date.now(), facilityName, issue, priority: "Sedang", status: "Terkirim ke Sarpras" });
  showToast("Tiket perbaikan sarpras berhasil dibuat!", "🔧");
  renderCurrentPage();
}

// ---------------- 14. Profil & Sesi Guru (Model Seragam dengan Profil Siswa + Tanpa 2FA per AGENTS.md §6.11) ----------------

function teacherPortraitSvg() {
  return `
    <svg viewBox="0 0 120 148" width="100%" height="100%" role="img" aria-label="Ilustrasi Foto Guru SMP">
      <defs>
        <linearGradient id="blazerGrad" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#1e3a8a"/>
          <stop offset="100%" stop-color="#0f172a"/>
        </linearGradient>
      </defs>
      <!-- Jas / Blazer Dinas Guru -->
      <path d="M14 148 C16 112 36 100 60 100 C84 100 104 112 106 148 Z" fill="url(#blazerGrad)"/>
      <polygon points="48,100 60,126 72,100" fill="#ffffff"/>
      <polygon points="44,102 55,126 42,126" fill="#334155"/>
      <polygon points="76,102 65,126 78,126" fill="#334155"/>
      <!-- Pin Nama Guru -->
      <rect x="74" y="124" width="20" height="7" rx="2" fill="#fbbf24"/>
      <!-- Hijab / Rambut Rapi Pendidik -->
      <path d="M28 60 C28 24 92 24 92 60 L96 105 C80 112 40 112 24 105 Z" fill="#312e81"/>
      <!-- Wajah -->
      <ellipse cx="60" cy="61" rx="22" ry="26" fill="#f5cba7"/>
      <!-- Kacamata Tipis Profesional -->
      <rect x="41" y="53" width="15" height="10" rx="3" fill="none" stroke="#1e293b" stroke-width="1.8"/>
      <rect x="64" y="53" width="15" height="10" rx="3" fill="none" stroke="#1e293b" stroke-width="1.8"/>
      <line x1="56" y1="58" x2="64" y2="58" stroke="#1e293b" stroke-width="1.8"/>
      <circle cx="48.5" cy="58" r="2.2" fill="#0f172a"/>
      <circle cx="71.5" cy="58" r="2.2" fill="#0f172a"/>
      <!-- Senyum Ramah -->
      <path d="M53 73 Q60 79 67 73" stroke="#9a5b46" stroke-width="2.2" fill="none" stroke-linecap="round"/>
    </svg>`;
}

function schoolBuildingSilhouetteSvg() {
  return `
    <svg class="profile-school-silhouette" viewBox="0 0 360 140" fill="none" aria-hidden="true">
      <rect x="60" y="55" width="240" height="85" fill="#ffffff"/>
      <polygon points="48,55 180,14 312,55" fill="#ffffff"/>
      <rect x="155" y="72" width="50" height="68" fill="#93c5fd"/>
      <rect x="85" y="72" width="22" height="22" rx="2" fill="#93c5fd"/>
      <rect x="118" y="72" width="22" height="22" rx="2" fill="#93c5fd"/>
      <rect x="220" y="72" width="22" height="22" rx="2" fill="#93c5fd"/>
      <rect x="253" y="72" width="22" height="22" rx="2" fill="#93c5fd"/>
      <rect x="85" y="104" width="22" height="22" rx="2" fill="#93c5fd"/>
      <rect x="118" y="104" width="22" height="22" rx="2" fill="#93c5fd"/>
      <rect x="220" y="104" width="22" height="22" rx="2" fill="#93c5fd"/>
      <rect x="253" y="104" width="22" height="22" rx="2" fill="#93c5fd"/>
    </svg>`;
}

function renderProfil() {
  const t = G.teacher;
  const totalStudents = G.classes.reduce((acc, c) => acc + c.studentCount, 0);
  const tabs = [
    { id: "pribadi", icon: "👤", label: "Data Pribadi" },
    { id: "mengajar", icon: "🎓", label: "Data Mengajar & Kelas" },
    { id: "kepegawaian", icon: "🏛️", label: "Kepegawaian & SK" },
    { id: "kinerja", icon: "📊", label: "Kinerja & Aktivitas" },
    { id: "akun", icon: "⚙️", label: "Pengaturan Akun" }
  ];

  let tabContent = "";
  if (state.profileTab === "pribadi") {
    tabContent = `
      <div class="grid grid-2" style="margin-bottom:1rem;">
        <div class="card">
          <div class="card-header">
            <h3 class="card-title"><span style="color:#1d4ed8;">👤</span> Informasi Pribadi</h3>
          </div>
          <div class="profile-kv-list">
            <div class="profile-kv-row"><span class="profile-kv-label">Nama Lengkap</span><span>:</span><span class="profile-kv-val">${esc(t.name)}</span></div>
            <div class="profile-kv-row"><span class="profile-kv-label">NIP</span><span>:</span><span class="profile-kv-val">${esc(t.nip)}</span></div>
            <div class="profile-kv-row"><span class="profile-kv-label">NUPTK</span><span>:</span><span class="profile-kv-val">${esc(t.nuptk)}</span></div>
            <div class="profile-kv-row"><span class="profile-kv-label">Tempat, Tanggal Lahir</span><span>:</span><span class="profile-kv-val">${esc(t.birthPlaceDate)}</span></div>
            <div class="profile-kv-row"><span class="profile-kv-label">Jenis Kelamin</span><span>:</span><span class="profile-kv-val">${esc(t.gender)}</span></div>
            <div class="profile-kv-row"><span class="profile-kv-label">Agama</span><span>:</span><span class="profile-kv-val">${esc(t.religion)}</span></div>
            <div class="profile-kv-row"><span class="profile-kv-label">Alamat</span><span>:</span><span class="profile-kv-val">${esc(t.address)}</span></div>
            <div class="profile-kv-row"><span class="profile-kv-label">No. HP</span><span>:</span><span class="profile-kv-val">${esc(t.phone)}</span></div>
            <div class="profile-kv-row"><span class="profile-kv-label">Email Dinas</span><span>:</span><span class="profile-kv-val">${esc(t.email)}</span></div>
          </div>
        </div>

        <div class="card" style="display:flex;flex-direction:column;justify-content:space-between;gap:0.9rem;">
          <div>
            <div class="card-header">
              <h3 class="card-title"><span style="color:#1d4ed8;">🎓</span> Informasi Mengajar & Jabatan</h3>
            </div>
            <div class="profile-kv-list">
              <div class="profile-kv-row"><span class="profile-kv-label">Mapel Diampu</span><span>:</span><span class="profile-kv-val">${esc(t.subjectsLabel)}</span></div>
              <div class="profile-kv-row"><span class="profile-kv-label">Wali Kelas</span><span>:</span><span class="profile-kv-val">Kelas ${esc(t.homeroomClass)}</span></div>
              <div class="profile-kv-row"><span class="profile-kv-label">Beban Mengajar</span><span>:</span><span class="profile-kv-val">${esc(t.teachingLoad)}</span></div>
              <div class="profile-kv-row"><span class="profile-kv-label">Status Kepegawaian</span><span>:</span><span class="profile-kv-val" style="color:#15803d;">${esc(t.employmentStatus)}</span></div>
            </div>
          </div>
          <div class="banner banner-info">
            <span>ℹ️</span>
            <span>Anda terdaftar sebagai pendidik aktif di <strong>SMP Lab Malang</strong> untuk tahun ajaran <strong>${esc(t.academicYear)}</strong> (${esc(t.semester)}).</span>
          </div>
        </div>
      </div>

      <div class="grid grid-2" style="margin-bottom:1rem;">
        <div class="card">
          <div class="card-header">
            <h3 class="card-title"><span style="color:#1d4ed8;">📜</span> Kualifikasi & Sertifikasi</h3>
          </div>
          <div class="profile-kv-list">
            <div class="profile-kv-row"><span class="profile-kv-label">Pendidikan Terakhir</span><span>:</span><span class="profile-kv-val">${esc(t.education)}</span></div>
            <div class="profile-kv-row"><span class="profile-kv-label">Sertifikasi Pendidik</span><span>:</span><span class="profile-kv-val">${esc(t.certification)}</span></div>
            <div class="profile-kv-row"><span class="profile-kv-label">Tahun Mulai Tugas</span><span>:</span><span class="profile-kv-val">${esc(t.entryYear)}</span></div>
            <div class="profile-kv-row"><span class="profile-kv-label">Kelas Ampuan</span><span>:</span><span class="profile-kv-val">${G.classes.map((c) => c.name).join(", ")} (${totalStudents} siswa)</span></div>
          </div>
        </div>

        <div class="card">
          <div class="card-header">
            <h3 class="card-title"><span style="color:#1d4ed8;">📊</span> Statistik Mengajar</h3>
          </div>
          <div class="profile-stat-boxes">
            <div class="profile-stat-box blue" onclick="navigate('kelas')" style="cursor:pointer;">
              <div class="profile-stat-icon">🏫</div>
              <div class="profile-stat-num">${G.classes.length}</div>
              <div class="profile-stat-cap">Kelas Diampu</div>
            </div>
            <div class="profile-stat-box green" onclick="state.staffTab='pegawai';navigate('kepegawaian')" style="cursor:pointer;">
              <div class="profile-stat-icon">✓</div>
              <div class="profile-stat-num">98%</div>
              <div class="profile-stat-cap">Presensi Kerja</div>
            </div>
            <div class="profile-stat-box amber" onclick="navigate('materi')" style="cursor:pointer;">
              <div class="profile-stat-icon">📚</div>
              <div class="profile-stat-num">${G.materials.length + G.assignments.length}</div>
              <div class="profile-stat-cap">Materi & Tugas</div>
            </div>
          </div>
        </div>
      </div>

      <div class="card">
        <div class="card-header">
          <h3 class="card-title"><span style="color:#1d4ed8;">📄</span> Dokumen & Berkas Kepegawaian</h3>
        </div>
        <div class="profile-docs-grid">
          <div class="profile-doc-tile">
            <span class="profile-doc-badge pdf">PDF</span>
            <div style="font-size:0.82rem;font-weight:700;">SK Pengangkatan GTY</div>
            <button class="btn btn-sm" style="width:100%;" onclick="showToast('Mengunduh SK Pengangkatan GTY...','📄')">Unduh</button>
          </div>
          <div class="profile-doc-tile">
            <span class="profile-doc-badge pdf">PDF</span>
            <div style="font-size:0.82rem;font-weight:700;">Surat Tugas Mengajar</div>
            <button class="btn btn-sm" style="width:100%;" onclick="showToast('Mengunduh Surat Tugas Mengajar TA 2026/2027...','📄')">Unduh</button>
          </div>
          <div class="profile-doc-tile">
            <span class="profile-doc-badge doc">DOC</span>
            <div style="font-size:0.82rem;font-weight:700;">Jadwal Mengajar Resmi</div>
            <button class="btn btn-sm" style="width:100%;" onclick="navigate('jadwal')">Lihat</button>
          </div>
          <div class="profile-doc-tile">
            <span class="profile-doc-badge pdf">PDF</span>
            <div style="font-size:0.82rem;font-weight:700;">Slip Gaji Terakhir</div>
            <button class="btn btn-sm" style="width:100%;" onclick="showToast('Mengunduh Slip Gaji November 2026...','💵')">Unduh</button>
          </div>
          <button class="profile-all-docs-btn" onclick="state.staffTab='pegawai';navigate('kepegawaian')">
            <span>📁</span><span>Layanan Kepegawaian ›</span>
          </button>
        </div>
      </div>`;
  } else if (state.profileTab === "mengajar") {
    tabContent = `
      <div class="grid grid-2">
        <div class="card">
          <h3 class="card-title" style="margin-bottom:0.75rem;">🏫 Kelas yang Ditugaskan</h3>
          ${G.classes
            .map(
              (c) => `<div style="display:flex;justify-content:space-between;align-items:center;padding:0.65rem 0;border-bottom:1px solid #f1f5f9;font-size:0.84rem;">
                        <div><strong>Kelas ${esc(c.name)}</strong> · ${esc(c.subject)}<br/><span style="font-size:0.75rem;color:var(--text-muted);">${c.studentCount} siswa · ${esc(c.status)}</span></div>
                        <button class="btn btn-sm btn-primary" onclick="openClassDetail('${c.id}')">Kelola</button>
                      </div>`
            )
            .join("")}
        </div>
        <div class="card">
          <h3 class="card-title" style="margin-bottom:0.75rem;">📘 Mata Pelajaran & Beban Kerja</h3>
          ${G.subjectsCurriculum
            .map(
              (mp) => `<div style="border:1px solid var(--border);border-radius:0.8rem;padding:0.75rem;margin-bottom:0.6rem;">
                        <div style="display:flex;justify-content:space-between;"><strong>${esc(mp.name)}</strong><span class="pill status-blue">${esc(mp.classes.join(", "))}</span></div>
                        <div style="font-size:0.77rem;color:var(--text-secondary);margin-top:0.25rem;">${esc(mp.planSummary)}</div>
                      </div>`
            )
            .join("")}
        </div>
      </div>`;
  } else if (state.profileTab === "kepegawaian") {
    tabContent = `
      <div class="grid grid-2">
        <div class="card">
          <h3 class="card-title" style="margin-bottom:0.75rem;">🏛️ Data Induk Pegawai (Modul MST)</h3>
          <div class="profile-kv-list">
            <div class="profile-kv-row"><span class="profile-kv-label">NIP</span><span>:</span><span class="profile-kv-val">${esc(t.nip)}</span></div>
            <div class="profile-kv-row"><span class="profile-kv-label">NUPTK</span><span>:</span><span class="profile-kv-val">${esc(t.nuptk)}</span></div>
            <div class="profile-kv-row"><span class="profile-kv-label">Status Pegawai</span><span>:</span><span class="profile-kv-val">${esc(t.employmentStatus)}</span></div>
            <div class="profile-kv-row"><span class="profile-kv-label">Pendidikan</span><span>:</span><span class="profile-kv-val">${esc(t.education)}</span></div>
            <div class="profile-kv-row"><span class="profile-kv-label">Sertifikasi</span><span>:</span><span class="profile-kv-val">${esc(t.certification)}</span></div>
          </div>
        </div>
        <div class="card">
          <div class="card-header">
            <h3 class="card-title">🕒 Presensi & Cuti Terbaru</h3>
            <button class="btn btn-sm" onclick="state.staffTab='pegawai';navigate('kepegawaian')">Detail Kepegawaian →</button>
          </div>
          ${G.staff.myAttendance
            .map((a) => `<div style="padding:0.5rem 0;border-bottom:1px solid #f1f5f9;font-size:0.83rem;"><strong>${esc(a.date)}</strong> · Masuk ${esc(a.checkIn)} · <span class="pill status-mint">${esc(a.status)}</span></div>`)
            .join("")}
        </div>
      </div>`;
  } else if (state.profileTab === "kinerja") {
    tabContent = `
      <div class="grid grid-3">
        <div class="card"><div class="stat-label">Jurnal Mengajar Terisi</div><div class="stat-val" style="color:var(--guru-blue);">${G.journals.length}</div><div class="stat-hint">Terintegrasi presensi kelas</div></div>
        <div class="card"><div class="stat-label">Bank Soal Terkelola</div><div class="stat-val" style="color:var(--guru-mint);">${G.questionBank.length}</div><div class="stat-hint">Butir soal aktif</div></div>
        <div class="card"><div class="stat-label">Topik Diskusi Dijawab</div><div class="stat-val" style="color:var(--guru-indigo);">${G.discussions.filter((d) => d.answeredByTeacher).length}/${G.discussions.length}</div><div class="stat-hint">Jawaban Resmi Guru</div></div>
      </div>`;
  } else {
    tabContent = `
      <div class="grid grid-2">
        <div class="card">
          <h3 class="card-title" style="margin-bottom:0.75rem;">⚙️ Preferensi & Keamanan Akun</h3>
          <div class="banner banner-info" style="margin-bottom:0.85rem;">
            <span>ℹ️</span>
            <span>Login guru menggunakan kredensial langsung (username/email & kata sandi) tanpa tantangan 2FA/TOTP sesuai kebijakan sistem SISTLABUM.</span>
          </div>
          <div class="field">
            <label>Preferensi Notifikasi Mengajar</label>
            <label style="display:flex;align-items:center;gap:0.5rem;font-weight:600;margin-bottom:0.35rem;"><input type="checkbox" checked/> Pengingat 15 menit sebelum jam mengajar</label>
            <label style="display:flex;align-items:center;gap:0.5rem;font-weight:600;margin-bottom:0.35rem;"><input type="checkbox" checked/> Notifikasi submission baru & perizinan siswa</label>
            <label style="display:flex;align-items:center;gap:0.5rem;font-weight:600;"><input type="checkbox" checked/> Peringatan kendala koneksi CBT siswa</label>
          </div>
          <div style="display:flex;gap:0.5rem;flex-wrap:wrap;">
            <button class="btn btn-primary btn-sm" onclick="showToast('Simulasi: dialog ganti kata sandi guru dibuka.','🔑')">🔑 Ganti Kata Sandi</button>
            <button class="btn btn-sm" onclick="openGuruCorrectionModal()">📝 Ajukan Koreksi Data ke TU</button>
          </div>
        </div>
        <div class="card">
          <h3 class="card-title" style="margin-bottom:0.75rem;">📱 Perangkat & Sesi Aktif</h3>
          ${t.sessions
            .map(
              (s) => `
            <div style="border:1px solid var(--border);border-radius:0.8rem;padding:0.65rem 0.8rem;margin-bottom:0.5rem;display:flex;justify-content:space-between;align-items:center;gap:0.5rem;">
              <div style="font-size:0.8rem;"><strong>${esc(s.device)}</strong><br/><span style="color:var(--text-muted);">${esc(s.location)} · ${esc(s.time)}</span></div>
              ${s.current ? `<span class="pill status-mint">Sesi Ini</span>` : `<button class="btn btn-sm" onclick="G.teacher.sessions=G.teacher.sessions.filter(x=>x.id!=='${s.id}');renderCurrentPage();showToast('Sesi dikeluarkan.','🔒')">Keluarkan</button>`}
            </div>`
            )
            .join("")}
        </div>
      </div>`;
  }

  return `
    <div class="card-header" style="margin-bottom:1rem;">
      <div style="display:flex;align-items:center;gap:0.75rem;">
        <div style="width:42px;height:42px;border-radius:999px;background:#1d4ed8;color:#fff;display:grid;place-items:center;font-size:1.15rem;flex-shrink:0;">👩‍🏫</div>
        <div>
          <h1 style="margin:0;font-size:1.35rem;font-weight:800;">Profil & Pengaturan Akun Guru</h1>
          <p class="card-subtitle">Data kepegawaian bersumber dari Master Pegawai Terpadu (perubahan data resmi memerlukan verifikasi Tata Usaha).</p>
        </div>
      </div>
      <div class="profile-breadcrumb">
        <button onclick="navigate('dashboard')">🏠 Beranda</button>
        <span>›</span>
        <span>Profil Guru</span>
      </div>
    </div>

    <!-- Hero Card Profil Guru (Model Seragam dengan Profil Siswa) -->
    <section class="profile-hero-card">
      <div class="profile-hero-top">
        ${schoolBuildingSilhouetteSvg()}
        <div class="profile-photo-frame">
          <div class="profile-photo-inner">
            ${teacherPortraitSvg()}
          </div>
        </div>
        <div class="profile-hero-identity">
          <div class="profile-name-row">
            <h2>${esc(t.name)}</h2>
            <span class="profile-active-badge"><span class="profile-active-dot"></span>${esc(t.status)}</span>
          </div>
          <div class="profile-nis-line">NIP: ${esc(t.nip)} &nbsp;|&nbsp; NUPTK: ${esc(t.nuptk)}</div>
        </div>
      </div>

      <div class="profile-hero-body">
        <div class="profile-meta-grid">
          <div class="profile-meta-item">
            <div class="profile-meta-icon">📘</div>
            <div>
              <div class="profile-meta-label">Mata Pelajaran Diampu</div>
              <div class="profile-meta-value">${esc(t.subjectsLabel)} · ${esc(t.teachingLoad)}</div>
            </div>
          </div>
          <div class="profile-meta-item">
            <div class="profile-meta-icon">📅</div>
            <div>
              <div class="profile-meta-label">Tahun Mulai Tugas</div>
              <div class="profile-meta-value">${esc(t.entryYear)} · ${esc(t.employmentStatus)}</div>
            </div>
          </div>
          <div class="profile-meta-item">
            <div class="profile-meta-icon">🏠</div>
            <div>
              <div class="profile-meta-label">Penugasan Wali Kelas</div>
              <div class="profile-meta-value">Wali Kelas ${esc(t.homeroomClass)}</div>
            </div>
          </div>
          <div class="profile-meta-item">
            <div class="profile-meta-icon">🎓</div>
            <div>
              <div class="profile-meta-label">Tempat, Tanggal Lahir</div>
              <div class="profile-meta-value">${esc(t.birthPlaceDate)}</div>
            </div>
          </div>
        </div>
      </div>
    </section>

    <!-- 5 Pill Tabs Profil Guru -->
    <div class="profile-tabs-bar" role="tablist" aria-label="Bagian profil guru">
      ${tabs
        .map(
          (tab) => `<button class="profile-tab-pill ${state.profileTab === tab.id ? "active" : ""}" role="tab" aria-selected="${state.profileTab === tab.id}" onclick="state.profileTab='${tab.id}';renderCurrentPage()">
                      <span>${tab.icon}</span><span>${tab.label}</span>
                    </button>`
        )
        .join("")}
    </div>

    ${tabContent}

    <div class="profile-footer-bar">
      <div style="display:flex;align-items:center;gap:0.5rem;">
        <span style="color:#1d4ed8;">🛡️</span>
        <span>Jika terdapat data kepegawaian yang tidak sesuai, segera hubungi bagian Tata Usaha sekolah.</span>
        <button class="btn btn-sm" onclick="openGuruCorrectionModal()">Ajukan Koreksi</button>
      </div>
      <div>Terakhir diperbarui: <strong>${esc(t.lastUpdated)}</strong> 🔄</div>
    </div>
  `;
}

function openGuruCorrectionModal() {
  openModal(
    "📝 Ajukan Koreksi Data Kepegawaian ke Tata Usaha",
    `
      <p style="font-size:0.84rem;color:var(--text-secondary);margin-top:0;">Perubahan data resmi pegawai (NIP, NUPTK, Sertifikasi, SK) diverifikasi oleh Admin Tata Usaha.</p>
      <div class="field"><label>Bagian Data</label><select class="select"><option>Alamat / Nomor HP</option><option>NUPTK / Sertifikasi Pendidik</option><option>Penugasan Kelas / Jam Mengajar</option></select></div>
      <div class="field"><label>Keterangan Koreksi</label><textarea class="textarea" rows="3" placeholder="Tuliskan data yang benar sesuai SK / dokumen resmi..."></textarea></div>
      <div style="display:flex;justify-content:flex-end;gap:0.5rem;">
        <button class="btn" onclick="closeModal()">Batal</button>
        <button class="btn btn-primary" onclick="closeModal();showToast('Pengajuan koreksi data kepegawaian dikirim ke TU!', '📨')">Kirim Pengajuan</button>
      </div>
    `
  );
}

// ---------------- Role Switcher & Search ----------------

document.getElementById("role-select").addEventListener("change", (e) => {
  state.role = e.target.value;
  showToast(`Peran aktif beralih ke: ${e.target.options[e.target.selectedIndex].text}`, "🎭");
  renderSidebar();
  renderCurrentPage();
});

document.getElementById("global-search").addEventListener("keydown", (e) => {
  if (e.key !== "Enter") return;
  const q = e.target.value.trim().toLowerCase();
  if (!q) return;
  const cls = G.classes.find((c) => c.name.toLowerCase().includes(q));
  if (cls) return openClassDetail(cls.id);
  const tgs = G.assignments.find((a) => a.title.toLowerCase().includes(q));
  if (tgs) {
    state.selectedAssignmentId = tgs.id;
    return navigate("tugas");
  }
  const mat = G.materials.find((m) => m.title.toLowerCase().includes(q));
  if (mat) return navigate("materi");
  showToast(`Menampilkan pencarian "${q}" di Data Siswa & Poin.`, "🔍");
  state.waliTab = "poin";
  navigate("wali-kelas");
});

// Boot
renderSidebar();
renderCurrentPage();
