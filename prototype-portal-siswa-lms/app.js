// Portal Siswa & LMS — SMP Laboratorium UM (SMP Lab Malang)
// Mengintegrasikan rancangan 24 halaman LMS + modul eksisting SISTLABUM

const D = window.LMS_DATA;

const state = {
  page: "dashboard",
  searchQuery: "",
  program: D.student.program,
  selectedSubjectId: null,
  subjectTab: "beranda",
  assignmentFilter: "all",
  selectedAssignmentId: D.assignments[0].id,
  submissionMethod: D.assignments[0].defaultMethod,
  scheduleView: "mingguan",
  calendarFilter: "Semua",
  discussionTab: "forum",
  selectedThreadId: D.discussions[0].id,
  selectedMsgId: D.privateMessages[0].id,
  announcementCat: "Semua",
  libraryQuery: "",
  libraryCat: "Semua",
  plannerTab: "gamifikasi",
  noteQuery: "",
  profileTab: "pribadi",
  cbt: {
    activeExamId: null,
    currentIdx: 0,
    secondsLeft: 0,
    timerHandle: null,
    autosaveHandle: null,
    answers: {},
    flagged: {},
    visited: { 0: true },
    finishedResult: null
  }
};

// ---------------- Helper Utilities ----------------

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

function openModal(title, htmlContent) {
  document.getElementById("modal-title").textContent = title;
  document.getElementById("modal-body").innerHTML = htmlContent;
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

function labiSvg(expression = "wave", size = 86) {
  const capColors = {
    wave: { cap: "#f43f5e", brim: "#be123c" },
    happy: { cap: "#34d399", brim: "#059669" },
    study: { cap: "#a78bfa", brim: "#7c3aed" },
    cheer: { cap: "#38bdf8", brim: "#0ea5e9" }
  };
  const c = capColors[expression] || capColors.wave;
  return `
    <span class="labi-anim" aria-hidden="true">
      <svg width="${size}" height="${Math.round((size * 140) / 120)}" viewBox="0 0 120 140" role="presentation">
        <ellipse cx="60" cy="132" rx="30" ry="6" fill="#000" opacity="0.14"/>
        <rect x="30" y="70" width="60" height="46" rx="18" fill="#6366f1"/>
        <rect x="40" y="66" width="40" height="50" rx="18" fill="#38bdf8"/>
        ${expression === "wave" ? `
          <g class="labi-arm">
            <rect x="66" y="74" width="12" height="36" rx="6" fill="#38bdf8"/>
            <circle cx="72" cy="112" r="7" fill="#fde68a"/>
          </g>` : ""}
        <circle cx="60" cy="44" r="30" fill="#fde68a"/>
        <path d="M30 40 Q60 8 90 40 Z" fill="${c.cap}"/>
        <rect x="54" y="8" width="12" height="10" rx="3" fill="${c.brim}"/>
        <circle cx="50" cy="44" r="4.8" fill="#1e293b"/>
        <circle cx="70" cy="44" r="4.8" fill="#1e293b"/>
        <circle cx="51.5" cy="42.5" r="1.5" fill="#fff"/>
        <circle cx="71.5" cy="42.5" r="1.5" fill="#fff"/>
        <circle cx="44" cy="54" r="4" fill="#fb7185" opacity="0.55"/>
        <circle cx="76" cy="54" r="4" fill="#fb7185" opacity="0.55"/>
        <path d="M50 56 Q60 65 70 56" stroke="#1e293b" stroke-width="3" fill="none" stroke-linecap="round"/>
      </svg>
    </span>`;
}

function statusPillClass(status) {
  const map = {
    todo: "status-todo",
    doing: "status-doing",
    submitted: "status-submitted",
    graded: "status-graded",
    late: "status-late"
  };
  return map[status] || "status-todo";
}

function calcSubjectProgress(subj) {
  const allItems = subj.chapters.flatMap((ch) => ch.items);
  if (!allItems.length) return { done: 0, total: 0, pct: 0 };
  const done = allItems.filter((i) => i.completed).length;
  return { done, total: allItems.length, pct: Math.round((done / allItems.length) * 100) };
}

function getActiveAssignmentCounts() {
  const pending = D.assignments.filter((a) => a.status === "todo" || a.status === "doing").length;
  const late = D.assignments.filter((a) => a.status === "late").length;
  return { pending, late, active: pending + late };
}

function getUnreadNotifsCount() {
  return D.notifications.filter((n) => n.unread).length;
}

// ---------------- Navigation ----------------

function renderSidebar() {
  const prog = D.programs[state.program];
  const { active, late } = getActiveAssignmentCounts();
  const unreadAnn = D.announcements.filter((a) => !a.read).length;
  const unreadMsg = D.discussions.reduce((acc, d) => acc + (d.unread || 0), 0) + D.privateMessages.filter((m) => m.unread).length;

  const groups = [
    {
      label: "Menu Utama LMS",
      items: [
        { id: "dashboard", icon: "🏠", label: "Dashboard" },
        { id: "pembelajaran", icon: "📚", label: "Pembelajaran", badge: `${D.subjects.length} Mapel` },
        { id: "tugas", icon: "📝", label: "Tugas Saya", badge: active ? `${active}` : "", badgeTone: late ? "danger" : "sun" },
        { id: "cbt", icon: "🖥️", label: "Ujian & Kuis (CBT)", badge: "1 Aktif", badgeTone: "mint" },
        { id: "jadwal", icon: "📅", label: "Jadwal & Kalender" },
        { id: "nilai", icon: "📊", label: "Nilai & Progres" },
        { id: "diskusi", icon: "💬", label: "Diskusi & Pesan", badge: unreadMsg ? `${unreadMsg}` : "", badgeTone: "sun" },
        { id: "pengumuman", icon: "📢", label: "Pengumuman", badge: unreadAnn ? `${unreadAnn}` : "", badgeTone: "danger" }
      ]
    },
    {
      label: "Layanan Siswa & SISTLABUM",
      items: [
        { id: "program-khusus", icon: "🌟", label: prog.menuTitle, badge: prog.badge, badgeTone: "mint" },
        { id: "kehadiran", icon: "🗓️", label: "Kehadiran & Izin", badge: `${D.attendance.summary.persentase}%` },
        { id: "kesiswaan", icon: "🏅", label: "Poin, Ekskul & BK" },
        { id: "perpustakaan", icon: "📖", label: "Perpustakaan" },
        { id: "dokumen", icon: "🗂️", label: "Dokumen & Administrasi" }
      ]
    },
    {
      label: "Pengembangan & Akun",
      items: [
        { id: "planner-catatan", icon: "🎯", label: "Gamifikasi, Planner & Catatan" },
        { id: "kelas-virtual", icon: "🎥", label: "Kelas Virtual" },
        { id: "profil", icon: "👤", label: "Profil & Sesi Saya" }
      ]
    }
  ];

  const nav = document.getElementById("sidebar-nav");
  nav.innerHTML = groups
    .map(
      (g) => `
      <div class="nav-group-label">${esc(g.label)}</div>
      ${g.items
        .map(
          (item) => `
          <button class="nav-item ${state.page === item.id ? "active" : ""}" onclick="navigate('${item.id}')">
            <span class="nav-icon">${item.icon}</span>
            <span class="nav-label">${esc(item.label)}</span>
            ${item.badge ? `<span class="nav-badge ${item.badgeTone || ""}">${esc(item.badge)}</span>` : ""}
          </button>`
        )
        .join("")}
    `
    )
    .join("");

  // Sync topbar notification badge & mobile bottom nav
  const badgeEl = document.getElementById("notif-badge");
  const nCount = getUnreadNotifsCount();
  badgeEl.textContent = nCount;
  badgeEl.style.display = nCount > 0 ? "grid" : "none";

  document.querySelectorAll(".bottom-nav-btn").forEach((btn) => {
    btn.classList.toggle("active", btn.dataset.page === state.page);
  });
}

function navigate(pageId, opts = {}) {
  state.page = pageId;
  if (opts.subjectId !== undefined) state.selectedSubjectId = opts.subjectId;
  if (opts.subjectTab) state.subjectTab = opts.subjectTab;
  if (pageId !== "pembelajaran" && !opts.keepSubject) state.selectedSubjectId = null;
  toggleSidebar(false);
  renderSidebar();
  renderCurrentPage();
  window.scrollTo({ top: 0, behavior: "smooth" });
}

function renderCurrentPage() {
  const el = document.getElementById("page-content");
  const map = {
    dashboard: renderDashboard,
    pembelajaran: renderPembelajaran,
    tugas: renderTugas,
    cbt: renderCbt,
    jadwal: renderJadwal,
    nilai: renderNilai,
    diskusi: renderDiskusi,
    pengumuman: renderPengumuman,
    "program-khusus": renderProgramKhusus,
    kehadiran: renderKehadiran,
    kesiswaan: renderKesiswaan,
    perpustakaan: renderPerpustakaan,
    dokumen: renderDokumen,
    "planner-catatan": renderPlannerCatatan,
    "kelas-virtual": renderKelasVirtual,
    profil: renderProfil,
    notifikasi: renderNotifikasi
  };
  const renderer = map[state.page] || renderDashboard;
  el.innerHTML = renderer();
}

// ---------------- 1. Dashboard Utama ----------------

function renderDashboard() {
  const s = D.student;
  const prog = D.programs[state.program];
  const todoCount = D.assignments.filter((a) => a.status === "todo" || a.status === "doing").length;
  const lateCount = D.assignments.filter((a) => a.status === "late").length;
  const upcomingExamCount = D.exams.filter((e) => e.status === "Tersedia" || e.status === "Terjadwal").length;
  const unreadDisc = D.discussions.reduce((acc, d) => acc + (d.unread || 0), 0);

  const urgentAssignments = D.assignments
    .filter((a) => a.status !== "graded")
    .slice(0, 4);

  const trendPts = D.grades.monthlyTrend;
  const svgPoints = trendPts
    .map((p, idx) => {
      const x = 28 + idx * 66;
      const y = 110 - ((p.score - 70) / 30) * 85;
      return `${x},${Math.round(y)}`;
    })
    .join(" ");

  return `
    <section class="hero-banner">
      <div>
        <div class="hero-meta-pills">
          <span class="hero-pill">🏫 SMP Lab Malang</span>
          <span class="hero-pill">🎓 Siswa · Kelas ${esc(s.className)}</span>
          <span class="hero-pill">📅 ${esc(s.academicYear)} · ${esc(s.semester)}</span>
          <span class="hero-pill">✨ ${esc(prog.label)}</span>
        </div>
        <h1 class="hero-title">Selamat pagi, ${esc(s.name)}!</h1>
        <p class="hero-sub">
          NIS ${esc(s.nis)} · Tetap semangat belajar! Kamu sudah menyelesaikan <strong>${s.weeklyGoalPercent}%</strong> target belajar mingguanmu dan menjaga streak <strong>${s.streakDays} hari</strong>.
        </p>
        <div class="hero-progress-wrap">
          <div class="hero-progress-label">
            <span>Target Belajar Mingguan</span>
            <span>${s.weeklyGoalPercent}%</span>
          </div>
          <div class="progress-track">
            <div class="progress-fill" style="width:${s.weeklyGoalPercent}%"></div>
          </div>
        </div>
      </div>

      <div class="hero-mascot">
        <div class="labi-bubble">
          <strong>Labi:</strong> "Halo ${esc(s.name.split(" ")[0])}! Ada <strong>${upcomingExamCount} ujian</strong> mendatang dan <strong>1 tugas</strong> perlu segera dikirim minggu ini."
        </div>
        ${labiSvg("wave", 88)}
      </div>
    </section>

    <!-- 6 Kartu Ringkasan Aktivitas (Dokumen Hal. 5) -->
    <div class="grid grid-6" style="margin-bottom:1.15rem;">
      <div class="stat-tile" onclick="navigate('tugas')">
        <div class="stat-top"><span class="stat-chip chip-sun">📝</span><span class="pill status-doing">Aktif</span></div>
        <div class="stat-val">${todoCount}</div>
        <div class="stat-label">Tugas belum selesai</div>
        <div class="stat-hint">Klik untuk kerjakan</div>
      </div>
      <div class="stat-tile" onclick="navigate('tugas')">
        <div class="stat-top"><span class="stat-chip chip-coral">⏰</span><span class="pill status-late">Perlu aksi</span></div>
        <div class="stat-val">${lateCount}</div>
        <div class="stat-label">Tugas terlambat</div>
        <div class="stat-hint">Melewati tenggat</div>
      </div>
      <div class="stat-tile" onclick="navigate('cbt')">
        <div class="stat-top"><span class="stat-chip chip-grape">🖥️</span><span class="pill status-purple">CBT</span></div>
        <div class="stat-val">${upcomingExamCount}</div>
        <div class="stat-label">Ujian mendatang</div>
        <div class="stat-hint">1 siap dikerjakan</div>
      </div>
      <div class="stat-tile" onclick="navigate('pembelajaran')">
        <div class="stat-top"><span class="stat-chip chip-sky">📖</span><span class="pill status-submitted">Baru</span></div>
        <div class="stat-val">4</div>
        <div class="stat-label">Materi baru</div>
        <div class="stat-hint">Dari ${D.subjects.length} mapel aktif</div>
      </div>
      <div class="stat-tile" onclick="navigate('diskusi')">
        <div class="stat-top"><span class="stat-chip chip-indigo">💬</span><span class="pill status-submitted">Forum</span></div>
        <div class="stat-val">${unreadDisc}</div>
        <div class="stat-label">Diskusi belum dibaca</div>
        <div class="stat-hint">Balasan guru mapel</div>
      </div>
      <div class="stat-tile" onclick="navigate('kehadiran')">
        <div class="stat-top"><span class="stat-chip chip-mint">🗓️</span><span class="pill status-graded">Baik</span></div>
        <div class="stat-val">${D.attendance.summary.persentase}%</div>
        <div class="stat-label">Kehadiran</div>
        <div class="stat-hint">Semester Ganjil</div>
      </div>
    </div>

    <div class="grid grid-dash">
      <div class="grid" style="align-content:start;">
        <!-- Jadwal Hari Ini -->
        <div class="card">
          <div class="card-header">
            <div>
              <h2 class="card-title">📅 Jadwal Pelajaran Hari Ini</h2>
              <p class="card-subtitle">Senin, 14 Desember 2026 · Sinkron dari Modul Akademik</p>
            </div>
            <button class="btn btn-sm" onclick="navigate('jadwal')">Lihat Jadwal Lengkap →</button>
          </div>
          <div class="table-wrap">
            <table class="data-table">
              <thead>
                <tr><th>Jam</th><th>Mata Pelajaran</th><th>Guru</th><th>Ruang / Tautan</th><th>Status</th></tr>
              </thead>
              <tbody>
                ${D.scheduleToday
                  .map(
                    (row) => `
                  <tr>
                    <td><strong>${esc(row.time)}</strong></td>
                    <td>${esc(row.subject)}</td>
                    <td>${esc(row.teacher)}</td>
                    <td>${esc(row.room)}</td>
                    <td><span class="pill ${row.status === "Sedang berlangsung" ? "status-graded" : row.status === "Selesai" ? "status-todo" : "status-submitted"}">${esc(row.status)}</span></td>
                  </tr>`
                  )
                  .join("")}
              </tbody>
            </table>
          </div>
        </div>

        <!-- Tugas yang Harus Segera Dikerjakan -->
        <div class="card">
          <div class="card-header">
            <div>
              <h2 class="card-title">🚀 Tugas yang Harus Segera Dikerjakan</h2>
              <p class="card-subtitle">Warna status berbeda sesuai progres pengerjaan</p>
            </div>
            <button class="btn btn-sm" onclick="navigate('tugas')">Semua Tugas →</button>
          </div>
          <div class="grid" style="gap:0.65rem;">
            ${urgentAssignments
              .map(
                (a) => `
              <div style="border:1px solid var(--border);border-radius:0.9rem;padding:0.8rem 0.95rem;display:flex;align-items:center;justify-content:space-between;gap:0.8rem;flex-wrap:wrap;">
                <div style="min-width:220px;flex:1;">
                  <div style="display:flex;align-items:center;gap:0.45rem;flex-wrap:wrap;margin-bottom:0.25rem;">
                    <span class="pill ${statusPillClass(a.status)}">${esc(a.statusLabel)}</span>
                    <span style="font-size:0.75rem;font-weight:700;color:var(--text-muted);">${esc(a.subjectName)} · ${esc(a.teacher)}</span>
                  </div>
                  <div style="font-weight:800;font-size:0.9rem;">${esc(a.title)}</div>
                  <div style="font-size:0.74rem;color:var(--text-muted);margin-top:0.2rem;">Diberikan: ${esc(a.assignedDate)} · <strong>Deadline: ${esc(a.deadline)}</strong></div>
                </div>
                <button class="btn btn-primary btn-sm" onclick="openAssignmentFromDashboard('${a.id}')">Buka Tugas</button>
              </div>`
              )
              .join("")}
          </div>
        </div>
      </div>

      <div class="grid" style="align-content:start;">
        <!-- Grafik Perkembangan Belajar Pribadi (Non-Shaming!) -->
        <div class="card">
          <div class="card-header">
            <div>
              <h2 class="card-title">📈 Perkembangan Belajar Saya</h2>
              <p class="card-subtitle">Hanya nilai terpublikasi & divalidasi guru (Privat)</p>
            </div>
            <button class="btn btn-sm" onclick="navigate('nilai')">Detail Nilai</button>
          </div>
          <div style="display:flex;gap:0.75rem;margin-bottom:0.75rem;flex-wrap:wrap;">
            <div style="flex:1;min-width:95px;background:#f8fafc;border:1px solid var(--border);border-radius:0.8rem;padding:0.6rem 0.75rem;">
              <div style="font-size:0.72rem;color:var(--text-muted);font-weight:700;">Rata-rata</div>
              <div style="font-size:1.3rem;font-weight:800;color:var(--siswa-indigo);">${D.grades.overallAvg}</div>
            </div>
            <div style="flex:1;min-width:95px;background:#f8fafc;border:1px solid var(--border);border-radius:0.8rem;padding:0.6rem 0.75rem;">
              <div style="font-size:0.72rem;color:var(--text-muted);font-weight:700;">Tugas Selesai</div>
              <div style="font-size:1.3rem;font-weight:800;color:var(--siswa-mint);">${D.grades.completionRate}%</div>
            </div>
            <div style="flex:1;min-width:95px;background:#f8fafc;border:1px solid var(--border);border-radius:0.8rem;padding:0.6rem 0.75rem;">
              <div style="font-size:0.72rem;color:var(--text-muted);font-weight:700;">Poin Aktivitas</div>
              <div style="font-size:1.3rem;font-weight:800;color:var(--siswa-sun);">⭐ ${s.activityPoints}</div>
            </div>
          </div>

          <svg viewBox="0 0 320 135" width="100%" style="background:#f8fafc;border-radius:0.85rem;border:1px solid var(--border);">
            <line x1="20" y1="25" x2="305" y2="25" stroke="#e2e8f0" stroke-dasharray="3"/>
            <line x1="20" y1="68" x2="305" y2="68" stroke="#e2e8f0" stroke-dasharray="3"/>
            <line x1="20" y1="110" x2="305" y2="110" stroke="#e2e8f0"/>
            <polyline fill="none" stroke="#4f46e5" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" points="${svgPoints}"/>
            ${trendPts
              .map((p, idx) => {
                const x = 28 + idx * 66;
                const y = Math.round(110 - ((p.score - 70) / 30) * 85);
                return `
                  <circle cx="${x}" cy="${y}" r="5" fill="#fff" stroke="#4f46e5" stroke-width="3"/>
                  <text x="${x}" y="${y - 10}" text-anchor="middle" font-size="10" font-weight="700" fill="#1e293b">${p.score}</text>
                  <text x="${x}" y="126" text-anchor="middle" font-size="10" font-weight="600" fill="#64748b">${p.month}</text>`;
              })
              .join("")}
          </svg>
          <p style="font-size:0.76rem;color:var(--text-secondary);margin:0.65rem 0 0;">
            💡 <strong>Fokus Peningkatan:</strong> Latihan tambahan pada bab <em>Operasi Hitung Campuran</em> (Matematika).
          </p>
        </div>

        <!-- Pengumuman Terbaru -->
        <div class="card">
          <div class="card-header">
            <div>
              <h2 class="card-title">📢 Pengumuman Terbaru</h2>
              <p class="card-subtitle">Dari Sekolah, Wali Kelas, Guru & Admin LMS</p>
            </div>
            <button class="btn btn-sm" onclick="navigate('pengumuman')">Lihat Semua</button>
          </div>
          <div class="grid" style="gap:0.55rem;">
            ${D.announcements
              .slice(0, 3)
              .map(
                (ann) => `
              <div style="border:1px solid var(--border);border-radius:0.85rem;padding:0.7rem 0.85rem;cursor:pointer;background:${ann.read ? "#fff" : "#f0f9ff"};" onclick="navigate('pengumuman')">
                <div style="display:flex;justify-content:space-between;gap:0.4rem;margin-bottom:0.2rem;">
                  <span class="pill ${ann.priority === "Penting" ? "status-late" : "status-submitted"}">${esc(ann.category)}</span>
                  <span style="font-size:0.72rem;color:var(--text-muted);">${esc(ann.date)}</span>
                </div>
                <div style="font-weight:700;font-size:0.84rem;">${esc(ann.title)}</div>
                <div style="font-size:0.74rem;color:var(--text-muted);margin-top:0.15rem;">Penerbit: ${esc(ann.publisher)}</div>
              </div>`
              )
              .join("")}
          </div>
        </div>

        <!-- Kartu Program Khusus SISTLABUM -->
        <div class="card" style="background:linear-gradient(135deg,#ecfdf5,#f0f9ff);border-color:#bae6fd;">
          <div class="card-header" style="margin-bottom:0.5rem;">
            <h2 class="card-title">🌟 ${esc(prog.menuTitle)}</h2>
            <span class="pill status-graded">${esc(prog.badge)}</span>
          </div>
          <p style="font-size:0.8rem;margin:0 0 0.65rem;color:var(--text-secondary);">${esc(prog.theme)}</p>
          <div class="progress-track light" style="margin-bottom:0.65rem;">
            <div class="progress-fill mint" style="width:${prog.progress}%"></div>
          </div>
          <button class="btn btn-sm btn-primary" onclick="navigate('program-khusus')">Buka Detail Program →</button>
        </div>
      </div>
    </div>
  `;
}

function openAssignmentFromDashboard(id) {
  state.selectedAssignmentId = id;
  const target = D.assignments.find((a) => a.id === id);
  if (target) state.submissionMethod = target.defaultMethod;
  navigate("tugas");
}

// ---------------- 2. Menu Pembelajaran (My Learning) ----------------

function renderPembelajaran() {
  if (state.selectedSubjectId) {
    const subj = D.subjects.find((s) => s.id === state.selectedSubjectId);
    if (subj) return renderSubjectDetail(subj);
  }

  return `
    <div class="card-header">
      <div>
        <h1 style="margin:0;font-size:1.35rem;font-weight:800;">📚 Pembelajaran Saya (Kelas ${esc(D.student.className)})</h1>
        <p class="card-subtitle">Mata pelajaran otomatis menyesuaikan penempatan kelas dari Modul Akademik.</p>
      </div>
      <button class="btn btn-sm" onclick="navigate('kelas-virtual')">🎥 Cek Kelas Virtual</button>
    </div>

    <div class="grid grid-3">
      ${D.subjects
        .map((subj) => {
          const p = calcSubjectProgress(subj);
          const taskCount = D.assignments.filter((a) => a.subjectId === subj.id).length;
          return `
          <article class="subject-card">
            <div class="subject-cover" style="background:${subj.gradient};">
              <div>
                <div style="display:flex;gap:0.4rem;margin-bottom:0.35rem;">
                  <span class="hero-pill">${esc(subj.category)}</span>
                  <span class="hero-pill">${esc(subj.jp)}</span>
                </div>
                <h2 style="margin:0;font-size:1.12rem;font-weight:800;">${esc(subj.name)}</h2>
                <div style="font-size:0.78rem;opacity:0.9;">${esc(subj.teacher)}</div>
              </div>
              <div style="font-size:1.85rem;">${subj.icon}</div>
            </div>
            <div class="subject-body">
              <div style="display:flex;justify-content:space-between;font-size:0.78rem;color:var(--text-secondary);font-weight:700;">
                <span>📖 ${p.total} materi · 📝 ${taskCount} tugas</span>
                <span>${p.pct}% selesai</span>
              </div>
              <div class="progress-track light">
                <div class="progress-fill indigo" style="width:${p.pct}%"></div>
              </div>
              <div style="font-size:0.74rem;color:var(--text-muted);">
                Aktivitas terakhir: ${esc(subj.lastActivity)}
              </div>
              <div style="margin-top:auto;padding-top:0.35rem;">
                <button class="btn btn-primary" style="width:100%;" onclick="openSubject('${subj.id}')">Buka Mata Pelajaran →</button>
              </div>
            </div>
          </article>`;
        })
        .join("")}
    </div>
  `;
}

function openSubject(id, tab = "beranda") {
  state.selectedSubjectId = id;
  state.subjectTab = tab;
  state.page = "pembelajaran";
  renderSidebar();
  renderCurrentPage();
}

function renderSubjectDetail(subj) {
  const p = calcSubjectProgress(subj);
  const tabs = [
    { id: "beranda", label: "Beranda" },
    { id: "materi", label: "Materi" },
    { id: "tugas", label: "Tugas" },
    { id: "kuis", label: "Kuis" },
    { id: "ujian", label: "Ujian" },
    { id: "diskusi", label: "Diskusi" },
    { id: "nilai", label: "Nilai" }
  ];

  let tabBody = "";
  if (state.subjectTab === "beranda") {
    tabBody = `
      <div class="grid grid-2">
        <div class="card">
          <h3 class="card-title">Deskripsi Mata Pelajaran</h3>
          <p style="font-size:0.86rem;line-height:1.6;color:var(--text-secondary);">${esc(subj.description)}</p>
          <div style="display:grid;gap:0.45rem;font-size:0.82rem;background:#f8fafc;padding:0.85rem;border-radius:0.8rem;border:1px solid var(--border);">
            <div><strong>Guru Pengampu:</strong> ${esc(subj.teacher)}</div>
            <div><strong>Kelas & Semester:</strong> ${esc(subj.className)} · ${esc(subj.semester)}</div>
            <div><strong>Beban Belajar:</strong> ${esc(subj.jp)} (${esc(subj.category)})</div>
          </div>
        </div>
        <div class="card">
          <h3 class="card-title">Progres Belajar Saya</h3>
          <p class="card-subtitle">${p.done} dari ${p.total} materi telah ditandai selesai (${p.pct}%)</p>
          <div class="progress-track light" style="margin:0.85rem 0;">
            <div class="progress-fill mint" style="width:${p.pct}%"></div>
          </div>
          <div class="banner banner-info">
            <span>ℹ️</span>
            <span>Materi dibuka bertahap sesuai tanggal publikasi dan urutan pembelajaran dari guru.</span>
          </div>
        </div>
      </div>`;
  } else if (state.subjectTab === "materi") {
    tabBody = subj.chapters
      .map(
        (ch) => `
      <div class="card" style="margin-bottom:1rem;">
        <div class="card-header">
          <div>
            <h3 class="card-title">📂 ${esc(ch.title)}</h3>
            <p class="card-subtitle">${esc(ch.publishNote)}</p>
          </div>
          <span class="pill status-submitted">${ch.items.length} materi</span>
        </div>
        <div class="grid" style="gap:0.6rem;">
          ${ch.items
            .map(
              (item) => `
            <div style="border:1px solid var(--border);border-radius:0.9rem;padding:0.8rem 0.95rem;display:flex;align-items:center;justify-content:space-between;gap:0.8rem;flex-wrap:wrap;background:${item.locked ? "#f8fafc" : "#fff"};opacity:${item.locked ? 0.72 : 1};">
              <div>
                <div style="display:flex;align-items:center;gap:0.45rem;flex-wrap:wrap;">
                  <span class="pill ${item.completed ? "status-graded" : item.locked ? "status-todo" : "status-doing"}">
                    ${item.locked ? "🔒 Terkunci" : item.completed ? "✅ Selesai" : "📘 Tersedia"}
                  </span>
                  <span style="font-size:0.74rem;font-weight:700;color:var(--text-muted);">${esc(item.meta)}</span>
                </div>
                <div style="font-weight:800;font-size:0.92rem;margin-top:0.25rem;">${esc(item.title)}</div>
                <div style="font-size:0.78rem;color:var(--text-secondary);">${esc(item.locked ? item.unlockDate : item.summary)}</div>
              </div>
              <div style="display:flex;gap:0.45rem;flex-wrap:wrap;">
                ${
                  item.locked
                    ? `<button class="btn btn-sm" disabled>Tunggu Jadwal</button>`
                    : `
                      <button class="btn btn-sm btn-primary" onclick="previewMaterial('${subj.id}','${ch.id}','${item.id}')">Buka Materi</button>
                      ${item.downloadable ? `<button class="btn btn-sm" onclick="showToast('Mengunduh ${esc(item.title)}...', '⬇️')">Unduh</button>` : ""}
                      <button class="btn btn-sm ${item.completed ? "" : "btn-mint"}" onclick="toggleMaterialComplete('${subj.id}','${ch.id}','${item.id}')">
                        ${item.completed ? "Batal Selesai" : "Tandai Selesai"}
                      </button>
                    `
                }
              </div>
            </div>`
            )
            .join("")}
        </div>
      </div>`
      )
      .join("");
  } else if (state.subjectTab === "tugas") {
    const subTasks = D.assignments.filter((a) => a.subjectId === subj.id);
    tabBody = `
      <div class="card">
        <h3 class="card-title" style="margin-bottom:0.8rem;">Daftar Tugas ${esc(subj.name)}</h3>
        ${
          subTasks.length
            ? subTasks
                .map(
                  (a) => `
              <div style="border:1px solid var(--border);border-radius:0.85rem;padding:0.85rem;margin-bottom:0.6rem;display:flex;justify-content:space-between;align-items:center;gap:0.75rem;flex-wrap:wrap;">
                <div>
                  <span class="pill ${statusPillClass(a.status)}">${esc(a.statusLabel)}</span>
                  <div style="font-weight:800;margin-top:0.25rem;">${esc(a.title)}</div>
                  <div style="font-size:0.76rem;color:var(--text-muted);">Tenggat: ${esc(a.deadline)}</div>
                </div>
                <button class="btn btn-primary btn-sm" onclick="openAssignmentFromDashboard('${a.id}')">Buka di Tugas Saya</button>
              </div>`
                )
                .join("")
            : `<p class="card-subtitle">Belum ada tugas tambahan pada mata pelajaran ini.</p>`
        }
      </div>`;
  } else if (state.subjectTab === "kuis" || state.subjectTab === "ujian") {
    const subExams = D.exams.filter((e) => e.subjectName.toLowerCase().includes(subj.name.split(" ")[0].toLowerCase()));
    tabBody = `
      <div class="card">
        <h3 class="card-title" style="margin-bottom:0.8rem;">${state.subjectTab === "kuis" ? "Kuis Latihan" : "Ujian & Evaluasi"} ${esc(subj.name)}</h3>
        ${
          subExams.length
            ? subExams
                .map(
                  (ex) => `
                <div style="border:1px solid var(--border);border-radius:0.85rem;padding:0.85rem;margin-bottom:0.6rem;display:flex;justify-content:space-between;align-items:center;gap:0.75rem;flex-wrap:wrap;">
                  <div>
                    <span class="pill status-purple">${esc(ex.type)}</span>
                    <div style="font-weight:800;margin-top:0.25rem;">${esc(ex.title)}</div>
                    <div style="font-size:0.76rem;color:var(--text-muted);">${ex.questionCount} soal · ${ex.durationMinutes} menit · ${esc(ex.window)}</div>
                  </div>
                  <button class="btn btn-primary btn-sm" onclick="navigate('cbt')">Buka di Ujian CBT</button>
                </div>`
                )
                .join("")
            : `<p class="card-subtitle">Belum ada ${state.subjectTab} terjadwal untuk mata pelajaran ini.</p>`
        }
      </div>`;
  } else if (state.subjectTab === "diskusi") {
    const subThreads = D.discussions.filter((d) => d.subjectId === subj.id);
    tabBody = `
      <div class="card">
        <div class="card-header">
          <h3 class="card-title">Forum Diskusi ${esc(subj.name)}</h3>
          <button class="btn btn-primary btn-sm" onclick="navigate('diskusi')">Buka Forum Lengkap →</button>
        </div>
        ${
          subThreads.length
            ? subThreads
                .map(
                  (t) => `
              <div style="border:1px solid var(--border);border-radius:0.85rem;padding:0.85rem;margin-bottom:0.6rem;">
                <div style="font-weight:800;">${esc(t.title)}</div>
                <div style="font-size:0.78rem;color:var(--text-secondary);margin:0.25rem 0;">${esc(t.body)}</div>
                <div style="font-size:0.74rem;color:var(--text-muted);">${t.replies.length} balasan · ${esc(t.time)}</div>
              </div>`
                )
                .join("")
            : `<p class="card-subtitle">Belum ada topik diskusi pada mapel ini.</p>`
        }
      </div>`;
  } else {
    const gr = D.grades.bySubject.find((g) => g.subjectId === subj.id);
    tabBody = `
      <div class="card">
        <h3 class="card-title" style="margin-bottom:0.7rem;">Hasil Evaluasi ${esc(subj.name)}</h3>
        ${
          gr
            ? `
            <p class="card-subtitle" style="margin-bottom:0.75rem;">Nilai Akhir Sementara (Terpublikasi): <strong>${gr.finalScore}</strong></p>
            <div class="table-wrap">
              <table class="data-table">
                <thead><tr><th>Komponen</th><th>Jenis</th><th>Bobot</th><th>Nilai</th><th>Status</th></tr></thead>
                <tbody>
                  ${gr.components
                    .map(
                      (c) => `
                    <tr>
                      <td><strong>${esc(c.name)}</strong></td>
                      <td>${esc(c.kind)}</td>
                      <td>${esc(c.weight)}</td>
                      <td><strong>${c.score ?? "—"}</strong></td>
                      <td><span class="pill ${c.score !== null ? "status-graded" : "status-doing"}">${esc(c.status)}</span></td>
                    </tr>`
                    )
                    .join("")}
                </tbody>
              </table>
            </div>`
            : `<p class="card-subtitle">Belum ada nilai yang dipublikasikan oleh guru.</p>`
        }
      </div>`;
  }

  return `
    <div style="margin-bottom:0.9rem;">
      <button class="btn btn-sm" onclick="state.selectedSubjectId=null;renderCurrentPage()">← Kembali ke Daftar Mapel</button>
    </div>
    <div class="hero-banner" style="background:${subj.gradient};padding:1.15rem 1.35rem;">
      <div>
        <div class="hero-meta-pills">
          <span class="hero-pill">${esc(subj.code)}</span>
          <span class="hero-pill">${esc(subj.jp)}</span>
          <span class="hero-pill">Kelas ${esc(subj.className)}</span>
        </div>
        <h1 class="hero-title">${subj.icon} ${esc(subj.name)}</h1>
        <p class="hero-sub" style="margin-bottom:0;">Pengampu: ${esc(subj.teacher)} · ${esc(subj.semester)}</p>
      </div>
      <div style="background:rgba(255,255,255,0.18);padding:0.75rem 1rem;border-radius:1rem;text-align:center;">
        <div style="font-size:1.5rem;font-weight:800;">${p.pct}%</div>
        <div style="font-size:0.74rem;">Progres Materi</div>
      </div>
    </div>

    <div class="tabs">
      ${tabs
        .map(
          (t) => `<button class="tab-btn ${state.subjectTab === t.id ? "active" : ""}" onclick="state.subjectTab='${t.id}';renderCurrentPage()">${t.label}</button>`
        )
        .join("")}
    </div>
    ${tabBody}
  `;
}

function toggleMaterialComplete(subjId, chId, itemId) {
  const subj = D.subjects.find((s) => s.id === subjId);
  const ch = subj?.chapters.find((c) => c.id === chId);
  const item = ch?.items.find((i) => i.id === itemId);
  if (!item) return;
  item.completed = !item.completed;
  if (item.completed) {
    D.student.activityPoints += 10;
    D.student.weeklyGoalPercent = Math.min(100, D.student.weeklyGoalPercent + 5);
    showToast(`"${item.title}" ditandai selesai (+10 poin aktivitas)!`, "🎉");
  } else {
    showToast(`Status selesai "${item.title}" dibatalkan.`, "ℹ️");
  }
  renderCurrentPage();
}

function previewMaterial(subjId, chId, itemId) {
  const subj = D.subjects.find((s) => s.id === subjId);
  const ch = subj?.chapters.find((c) => c.id === chId);
  const item = ch?.items.find((i) => i.id === itemId);
  if (!item) return;

  let interactiveHtml = `
    <div style="background:#f8fafc;border:1px solid var(--border);border-radius:0.9rem;padding:1rem;margin:0.85rem 0;">
      <div style="font-weight:700;margin-bottom:0.4rem;">Pratinjau ${esc(item.type)}: ${esc(item.title)}</div>
      <p style="font-size:0.84rem;color:var(--text-secondary);margin:0;">${esc(item.summary)}</p>
    </div>`;

  if (item.type === "Interaktif") {
    interactiveHtml = `
      <div style="background:#eef2ff;border:1px solid #c7d2fe;border-radius:0.95rem;padding:1rem;margin:0.85rem 0;">
        <div style="font-weight:800;margin-bottom:0.4rem;">🧪 Simulasi Interaktif: Garis Bilangan Bulat</div>
        <p style="font-size:0.82rem;margin:0 0 0.7rem;">Geser slider untuk melihat penjumlahan <strong>−3 + langkah</strong>:</p>
        <input type="range" min="-5" max="10" value="7" style="width:100%;" oninput="document.getElementById('sim-out').textContent='−3 + (' + this.value + ') = ' + (-3 + Number(this.value))"/>
        <div id="sim-out" style="margin-top:0.5rem;font-size:1rem;font-weight:800;color:var(--siswa-indigo);">−3 + (7) = 4</div>
      </div>`;
  } else if (item.type === "Video") {
    interactiveHtml = `
      <div style="background:#0f172a;color:#fff;border-radius:0.95rem;padding:2.2rem 1rem;text-align:center;margin:0.85rem 0;">
        <div style="font-size:2.2rem;margin-bottom:0.4rem;">▶️</div>
        <div style="font-weight:800;">Pemutar Video Pembelajaran Terintegrasi</div>
        <div style="font-size:0.78rem;opacity:0.8;margin-top:0.25rem;">${esc(item.meta)} · Sistem mencatat akses belajar siswa otomatis</div>
      </div>`;
  }

  openModal(
    `${subj.name} · ${item.title}`,
    `
      <div style="font-size:0.8rem;color:var(--text-muted);">${esc(ch.title)} · ${esc(item.meta)}</div>
      ${interactiveHtml}
      <div style="display:flex;justify-content:flex-end;gap:0.5rem;margin-top:1rem;">
        ${item.downloadable ? `<button class="btn" onclick="showToast('File materi diunduh', '⬇️')">⬇️ Unduh Materi</button>` : ""}
        <button class="btn btn-primary" onclick="if(!${item.completed}) toggleMaterialComplete('${subjId}','${chId}','${itemId}'); closeModal();">
          ${item.completed ? "Tutup" : "✅ Tandai Selesai & Tutup"}
        </button>
      </div>
    `
  );
}

// ---------------- 3. Menu Tugas Saya ----------------

function renderTugas() {
  const filters = [
    { id: "all", label: "Semua Tugas" },
    { id: "todo", label: "Belum dikerjakan" },
    { id: "doing", label: "Sedang dikerjakan" },
    { id: "submitted", label: "Sudah dikumpulkan" },
    { id: "graded", label: "Sudah dinilai" },
    { id: "late", label: "Terlambat" }
  ];

  const list = D.assignments.filter((a) => state.assignmentFilter === "all" || a.status === state.assignmentFilter);
  const selected = D.assignments.find((a) => a.id === state.selectedAssignmentId) || list[0] || D.assignments[0];

  const methods = [
    { id: "file", label: "📎 Upload File", hint: "PDF, DOCX, PPTX, Gambar (maks. 10 MB)" },
    { id: "text", label: "✍️ Jawaban Teks", hint: "Menulis jawaban langsung di editor" },
    { id: "link", label: "🔗 Link URL", hint: "URL Google Drive, Canva, atau video" },
    { id: "photo", label: "📷 Foto Pekerjaan", hint: "Foto hasil tulisan di buku tulis" },
    { id: "quiz", label: "☑️ Pilihan Ganda", hint: "Jawab kuis singkat langsung" },
    { id: "project", label: "📦 Proyek Multi-file", hint: "Beberapa file dalam satu pengumpulan" }
  ];

  const isLocked = selected.submissions.length > 0 && !selected.allowResubmit;

  return `
    <div class="card-header">
      <div>
        <h1 style="margin:0;font-size:1.35rem;font-weight:800;">📝 Tugas Saya (Assignment Management)</h1>
        <p class="card-subtitle">Mendukung 6 metode pengumpulan, simpan draf, rubrik penilaian, & snapshot bukti kumpul permanen.</p>
      </div>
    </div>

    <div class="tabs">
      ${filters
        .map(
          (f) => `<button class="tab-btn ${state.assignmentFilter === f.id ? "active" : ""}" onclick="state.assignmentFilter='${f.id}';renderCurrentPage()">${f.label}</button>`
        )
        .join("")}
    </div>

    <div class="split-layout">
      <div class="split-list">
        ${
          list.length
            ? list
                .map(
                  (a) => `
              <div class="list-item-card ${selected.id === a.id ? "active" : ""}" onclick="selectAssignment('${a.id}')">
                <div style="display:flex;justify-content:space-between;align-items:center;gap:0.4rem;margin-bottom:0.3rem;">
                  <span class="pill ${statusPillClass(a.status)}">${esc(a.statusLabel)}</span>
                  <span style="font-size:0.72rem;font-weight:700;color:var(--text-muted);">${esc(a.dueGroup)}</span>
                </div>
                <div style="font-weight:800;font-size:0.88rem;">${esc(a.title)}</div>
                <div style="font-size:0.75rem;color:var(--text-secondary);margin-top:0.2rem;">${esc(a.subjectName)} · ${esc(a.teacher)}</div>
                <div style="font-size:0.72rem;color:var(--text-muted);margin-top:0.2rem;">Tenggat: ${esc(a.deadline)}</div>
                ${a.status === "graded" ? `<div style="margin-top:0.3rem;font-size:0.76rem;font-weight:800;color:var(--siswa-mint);">Nilai: ${a.score}/${a.maxScore}</div>` : ""}
              </div>`
                )
                .join("")
            : `<div class="card"><p class="card-subtitle">Tidak ada tugas pada filter ini.</p></div>`
        }
      </div>

      <div class="card">
        <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:0.8rem;flex-wrap:wrap;margin-bottom:0.85rem;">
          <div>
            <span class="pill ${statusPillClass(selected.status)}">${esc(selected.statusLabel)}</span>
            <h2 style="margin:0.35rem 0 0.2rem;font-size:1.15rem;font-weight:800;">${esc(selected.title)}</h2>
            <div style="font-size:0.8rem;color:var(--text-muted);">${esc(selected.subjectName)} · ${esc(selected.teacher)} · Bobot: ${esc(selected.weight)} (Maks. ${selected.maxScore})</div>
          </div>
          <div style="text-align:right;font-size:0.76rem;color:var(--text-secondary);">
            <div>Diberikan: <strong>${esc(selected.assignedDate)}</strong></div>
            <div>Deadline: <strong style="color:${selected.status === "late" ? "var(--siswa-coral)" : "inherit"};">${esc(selected.deadline)}</strong></div>
          </div>
        </div>

        <div style="background:#f8fafc;border:1px solid var(--border);border-radius:0.85rem;padding:0.85rem;margin-bottom:0.9rem;">
          <div style="font-size:0.78rem;font-weight:800;color:var(--siswa-indigo);margin-bottom:0.25rem;">🎯 Tujuan Pembelajaran</div>
          <div style="font-size:0.83rem;margin-bottom:0.65rem;">${esc(selected.learningGoal)}</div>
          <div style="font-size:0.78rem;font-weight:800;margin-bottom:0.25rem;">📋 Instruksi Lengkap</div>
          <div style="font-size:0.83rem;color:var(--text-secondary);line-height:1.55;">${esc(selected.description)}</div>
          ${
            selected.attachments.length
              ? `<div style="margin-top:0.65rem;display:flex;gap:0.5rem;flex-wrap:wrap;">
                  ${selected.attachments.map((att) => `<button class="btn btn-sm" onclick="showToast('Mengunduh ${esc(att.name)}','📎')">📎 ${esc(att.name)} (${esc(att.size)})</button>`).join("")}
                 </div>`
              : ""
          }
        </div>

        <!-- Rubrik Penilaian -->
        <div style="margin-bottom:0.95rem;">
          <div style="font-size:0.8rem;font-weight:800;margin-bottom:0.4rem;">📏 Rubrik Penilaian</div>
          <div style="display:flex;gap:0.5rem;flex-wrap:wrap;">
            ${selected.rubric
              .map(
                (r) => `<div style="flex:1;min-width:160px;background:#fff;border:1px solid var(--border);border-radius:0.7rem;padding:0.55rem 0.7rem;font-size:0.76rem;">
                          <div style="font-weight:700;">${esc(r.aspect)}</div>
                          <div style="color:var(--siswa-indigo);font-weight:800;">Bobot ${esc(r.weight)}</div>
                        </div>`
              )
              .join("")}
          </div>
        </div>

        ${
          selected.status === "graded"
            ? `<div class="banner banner-safe" style="margin-bottom:1rem;">
                <span style="font-size:1.3rem;">🏆</span>
                <div>
                  <div style="font-weight:800;">Nilai Diterima: ${selected.score} / ${selected.maxScore}</div>
                  <div style="margin-top:0.2rem;"><strong>Catatan Guru:</strong> "${esc(selected.feedback)}"</div>
                </div>
              </div>`
            : ""
        }

        ${
          selected.submissions.length
            ? `<div style="background:#f0f9ff;border:1px solid #bae6fd;border-radius:0.85rem;padding:0.85rem;margin-bottom:1rem;">
                <div style="font-weight:800;font-size:0.82rem;color:#0369a1;margin-bottom:0.4rem;">🔒 Riwayat & Snapshot Pengumpulan Permanen</div>
                ${selected.submissions
                  .map(
                    (sub) => `
                  <div style="font-size:0.8rem;padding:0.45rem 0;border-top:1px dashed #bae6fd;">
                    <strong>Versi ${esc(sub.version)}</strong> · Bukti: <code>${esc(sub.receiptId)}</code> · ${esc(sub.submittedAt)}<br/>
                    Metode: ${esc(sub.method)} — <em>${esc(sub.summary)}</em>
                  </div>`
                  )
                  .join("")}
              </div>`
            : ""
        }

        ${
          !isLocked
            ? `
            <div style="border-top:1px solid var(--border);padding-top:0.95rem;">
              <div style="font-weight:800;font-size:0.88rem;margin-bottom:0.55rem;">📤 Area Pengumpulan Jawaban</div>
              <div style="display:flex;gap:0.4rem;flex-wrap:wrap;margin-bottom:0.8rem;">
                ${methods
                  .filter((m) => selected.allowedMethods.includes(m.id))
                  .map(
                    (m) => `<button class="tab-btn ${state.submissionMethod === m.id ? "active" : ""}" onclick="state.submissionMethod='${m.id}';renderCurrentPage()">${m.label}</button>`
                  )
                  .join("")}
              </div>

              ${renderSubmissionInput(selected)}

              ${
                selected.draft
                  ? `<div style="font-size:0.75rem;color:var(--siswa-sun);font-weight:700;margin-bottom:0.65rem;">💾 Draf terakhir tersimpan: ${esc(selected.draft.savedAt)}</div>`
                  : ""
              }

              <div style="display:flex;gap:0.6rem;flex-wrap:wrap;">
                <button class="btn" onclick="saveAssignmentDraft('${selected.id}')">💾 Simpan Draft</button>
                <button class="btn btn-primary" onclick="submitAssignment('${selected.id}')">🚀 Kumpulkan Tugas Sekarang</button>
              </div>
              <p style="font-size:0.73rem;color:var(--text-muted);margin:0.55rem 0 0;">
                🔒 Sistem menyimpan snapshot jawaban & stempel waktu secara permanen saat dikumpulkan. ${selected.allowResubmit ? "Guru mengizinkan pengumpulan ulang berversi." : "Pengumpulan hanya 1 kali."}
              </p>
            </div>`
            : `<div class="banner banner-info"><span>🔒</span><span>Tugas sudah dikumpulkan dan dikunci oleh aturan guru (snapshot tersimpan permanen).</span></div>`
        }
      </div>
    </div>
  `;
}

function selectAssignment(id) {
  state.selectedAssignmentId = id;
  const a = D.assignments.find((x) => x.id === id);
  if (a) state.submissionMethod = a.draft?.method || a.defaultMethod;
  renderCurrentPage();
}

function renderSubmissionInput(a) {
  const m = state.submissionMethod;
  const draftVal = a.draft?.content || "";
  if (m === "text") {
    return `
      <div class="field">
        <label for="sub-text">Tulis Jawaban Langsung</label>
        <textarea id="sub-text" class="textarea" rows="5" placeholder="Ketik jawabanmu dengan rapi di sini...">${esc(draftVal)}</textarea>
      </div>`;
  }
  if (m === "link") {
    return `
      <div class="field">
        <label for="sub-link">Tautan Google Drive / Video / Proyek</label>
        <input id="sub-link" class="input" type="url" placeholder="https://drive.google.com/file/d/..." value="${esc(draftVal)}" />
      </div>`;
  }
  if (m === "quiz") {
    return `
      <div class="field">
        <label>Pertanyaan Cepat: Simbol apa yang digunakan untuk menyatakan percabangan (YA/TIDAK) pada flowchart?</label>
        <select id="sub-quiz" class="select">
          <option value="Belah Ketupat (Diamond)">Belah Ketupat (Diamond)</option>
          <option value="Persegi Panjang (Process)">Persegi Panjang (Process)</option>
          <option value="Oval (Terminator)">Oval (Terminator)</option>
        </select>
      </div>`;
  }
  return `
    <div class="field">
      <label for="sub-file">${m === "photo" ? "Unggah Foto Hasil Pekerjaan (JPG/PNG)" : m === "project" ? "Unggah Beberapa File Proyek (PDF/PNG/ZIP)" : "Unggah File Tugas (PDF/DOCX/PPTX/Gambar, maks. 10 MB)"}</label>
      <input id="sub-file" class="input" type="file" ${m === "project" ? "multiple" : ""} accept="${m === "photo" ? "image/*" : ".pdf,.doc,.docx,.ppt,.pptx,.png,.jpg,.jpeg,.zip"}" />
      <div style="font-size:0.72rem;color:var(--text-muted);margin-top:0.25rem;">Validasi format & ukuran file otomatis berjalan sebelum unggah.</div>
    </div>`;
}

function readSubmissionSummary() {
  const m = state.submissionMethod;
  if (m === "text") {
    const val = document.getElementById("sub-text")?.value.trim();
    return val ? val.slice(0, 75) + (val.length > 75 ? "..." : "") : "Jawaban teks siswa";
  }
  if (m === "link") {
    return document.getElementById("sub-link")?.value.trim() || "https://drive.google.com/contoh-karya-siswa";
  }
  if (m === "quiz") {
    return "Jawaban kuis: " + (document.getElementById("sub-quiz")?.value || "Belah Ketupat (Diamond)");
  }
  const files = document.getElementById("sub-file")?.files;
  if (files && files.length) {
    return Array.from(files).map((f) => `${f.name} (${Math.max(1, Math.round(f.size / 1024))} KB)`).join(", ");
  }
  return m === "photo" ? "Foto_Pekerjaan_AhmadRasyid.jpg (1.4 MB)" : "Tugas_AhmadRasyid_VIIIA.pdf (1.8 MB)";
}

function saveAssignmentDraft(id) {
  const a = D.assignments.find((x) => x.id === id);
  if (!a) return;
  const content =
    document.getElementById("sub-text")?.value ||
    document.getElementById("sub-link")?.value ||
    "";
  a.draft = {
    method: state.submissionMethod,
    content,
    savedAt: "14 Des 2026 · " + new Date().toTimeString().slice(0, 5) + " WIB"
  };
  if (a.status === "todo") {
    a.status = "doing";
    a.statusLabel = "Sedang dikerjakan";
  }
  showToast("Draf tugas berhasil disimpan!", "💾");
  renderSidebar();
  renderCurrentPage();
}

function submitAssignment(id) {
  const a = D.assignments.find((x) => x.id === id);
  if (!a) return;
  const summary = readSubmissionSummary();
  const ver = `v${a.submissions.length + 1}`;
  const receiptId = `SUB-20261214-${Math.floor(1000 + Math.random() * 8999)}`;
  const timeNow = "14 Des 2026 · " + new Date().toTimeString().slice(0, 5) + " WIB";

  a.submissions.push({
    version: ver,
    receiptId,
    method: state.submissionMethod.toUpperCase(),
    summary,
    submittedAt: timeNow,
    lockedSnapshot: true
  });
  a.status = "submitted";
  a.statusLabel = "Sudah dikumpulkan";
  a.draft = null;
  D.student.activityPoints += 20;

  showToast(`Tugas terkumpul! Bukti: ${receiptId} (+20 poin)`, "🚀");
  renderSidebar();
  renderCurrentPage();
}

// ---------------- 4. Menu Ujian & Kuis (CBT) ----------------

function renderCbt() {
  return `
    <div class="card-header">
      <div>
        <h1 style="margin:0;font-size:1.35rem;font-weight:800;">🖥️ Menu Ujian & Kuis (CBT)</h1>
        <p class="card-subtitle">Terhubung dengan modul CBT sekolah · Timer server-validated, autosave, acak soal & 8 tipe soal.</p>
      </div>
    </div>

    <div class="banner banner-info" style="margin-bottom:1rem;">
      <span>🛡️</span>
      <span><strong>Keamanan Ujian:</strong> Batas waktu dikelola server (tidak hanya JavaScript browser), jawaban tersimpan otomatis bila koneksi terputus, dan aktivitas ujian diaudit.</span>
    </div>

    <div class="grid grid-3" style="margin-bottom:1.15rem;">
      ${D.exams
        .map(
          (ex) => `
        <div class="card" style="display:flex;flex-direction:column;gap:0.65rem;">
          <div style="display:flex;justify-content:space-between;align-items:center;gap:0.4rem;">
            <span class="pill status-purple">${esc(ex.type)}</span>
            <span class="pill ${ex.status === "Tersedia" ? "status-graded" : ex.status === "Terjadwal" ? "status-doing" : "status-submitted"}">${esc(ex.status)}</span>
          </div>
          <h2 style="margin:0;font-size:1rem;font-weight:800;">${esc(ex.title)}</h2>
          <div style="font-size:0.8rem;color:var(--text-secondary);">
            <div>📚 ${esc(ex.subjectName)} · ${esc(ex.teacher)}</div>
            <div>❓ ${ex.questionCount} soal · ⏱️ ${ex.durationMinutes} menit</div>
            <div>📅 ${esc(ex.window)}</div>
            <div>🔁 Percobaan: ${ex.attemptsUsed}/${ex.maxAttempts}</div>
          </div>
          <div style="margin-top:auto;padding-top:0.4rem;">
            ${
              ex.status === "Tersedia"
                ? `<button class="btn btn-primary" style="width:100%;" onclick="openPreExamModal('${ex.id}')">Mulai Ujian CBT →</button>`
                : ex.status.startsWith("Selesai")
                ? `<button class="btn" style="width:100%;" onclick="openPreExamModal('${ex.id}')">Lihat Detail / Ulangi Latihan</button>`
                : `<button class="btn" style="width:100%;" disabled>Belum Dibuka</button>`
            }
          </div>
        </div>`
        )
        .join("")}
    </div>

    ${
      state.cbt.finishedResult
        ? renderCbtResultCard(state.cbt.finishedResult)
        : `<div class="card">
            <h3 class="card-title">📋 Bentuk Soal yang Didukung Sistem CBT</h3>
            <p class="card-subtitle" style="margin-bottom:0.75rem;">Klik <strong>Mulai Ujian CBT</strong> pada Ulangan Harian 2 Matematika di atas untuk mencoba simulator interaktif semua 8 tipe soal ini:</p>
            <div class="grid grid-4">
              <div style="border:1px solid var(--border);border-radius:0.8rem;padding:0.65rem;font-size:0.8rem;"><strong>1. Pilihan Ganda</strong><br/><span style="color:var(--text-muted);">Satu jawaban benar</span></div>
              <div style="border:1px solid var(--border);border-radius:0.8rem;padding:0.65rem;font-size:0.8rem;"><strong>2. PG Kompleks</strong><br/><span style="color:var(--text-muted);">Lebih dari satu jawaban</span></div>
              <div style="border:1px solid var(--border);border-radius:0.8rem;padding:0.65rem;font-size:0.8rem;"><strong>3. Benar / Salah</strong><br/><span style="color:var(--text-muted);">Evaluasi pernyataan</span></div>
              <div style="border:1px solid var(--border);border-radius:0.8rem;padding:0.65rem;font-size:0.8rem;"><strong>4. Isian Singkat</strong><br/><span style="color:var(--text-muted);">Jawaban pendek</span></div>
              <div style="border:1px solid var(--border);border-radius:0.8rem;padding:0.65rem;font-size:0.8rem;"><strong>5. Esai</strong><br/><span style="color:var(--text-muted);">Dinilai guru</span></div>
              <div style="border:1px solid var(--border);border-radius:0.8rem;padding:0.65rem;font-size:0.8rem;"><strong>6. Menjodohkan</strong><br/><span style="color:var(--text-muted);">Pasangan konsep</span></div>
              <div style="border:1px solid var(--border);border-radius:0.8rem;padding:0.65rem;font-size:0.8rem;"><strong>7. Upload Jawaban</strong><br/><span style="color:var(--text-muted);">Foto / dokumen</span></div>
              <div style="border:1px solid var(--border);border-radius:0.8rem;padding:0.65rem;font-size:0.8rem;"><strong>8. Soal Gambar</strong><br/><span style="color:var(--text-muted);">Diagram / grafik</span></div>
            </div>
          </div>`
    }
  `;
}

function openPreExamModal(examId) {
  const ex = D.exams.find((e) => e.id === examId);
  if (!ex) return;
  openModal(
    `Persiapan Ujian: ${ex.title}`,
    `
      <div style="display:grid;gap:0.45rem;font-size:0.84rem;background:#f8fafc;border:1px solid var(--border);border-radius:0.85rem;padding:0.9rem;margin-bottom:0.85rem;">
        <div><strong>Mata Pelajaran:</strong> ${esc(ex.subjectName)}</div>
        <div><strong>Guru / Penyelenggara:</strong> ${esc(ex.teacher)}</div>
        <div><strong>Jumlah Soal & Durasi:</strong> ${ex.questionCount} soal · ${ex.durationMinutes} menit</div>
        <div><strong>Waktu Pelaksanaan:</strong> ${esc(ex.window)}</div>
        <div><strong>Batas Percobaan:</strong> ${ex.attemptsUsed} / ${ex.maxAttempts}</div>
      </div>
      <div style="font-weight:800;font-size:0.85rem;margin-bottom:0.35rem;">📜 Petunjuk & Aturan Ujian</div>
      <ul style="margin:0 0 0.9rem 1.1rem;padding:0;font-size:0.82rem;color:var(--text-secondary);line-height:1.5;">
        ${ex.rules.map((r) => `<li>${esc(r)}</li>`).join("")}
      </ul>
      ${
        ex.requireToken
          ? `<div class="field">
              <label for="cbt-token-input">Token Ujian (Contoh demo: <code>${esc(ex.sampleToken)}</code>)</label>
              <input id="cbt-token-input" class="input" value="${esc(ex.sampleToken)}" placeholder="Masukkan token dari pengawas"/>
            </div>`
          : ""
      }
      <div style="display:flex;justify-content:flex-end;gap:0.5rem;">
        <button class="btn" onclick="closeModal()">Batal</button>
        <button class="btn btn-primary" onclick="startCbtSession('${ex.id}')">🚀 Mulai Kerjakan Ujian</button>
      </div>
    `
  );
}

function startCbtSession(examId) {
  const ex = D.exams.find((e) => e.id === examId);
  if (!ex) return;
  if (ex.requireToken) {
    const val = (document.getElementById("cbt-token-input")?.value || "").trim().toUpperCase();
    if (val !== ex.sampleToken) {
      showToast("Token ujian tidak sesuai! Gunakan contoh: " + ex.sampleToken, "❌");
      return;
    }
  }
  closeModal();
  state.cbt.activeExamId = examId;
  state.cbt.currentIdx = 0;
  state.cbt.secondsLeft = ex.durationMinutes * 60;
  state.cbt.answers = {};
  state.cbt.flagged = {};
  state.cbt.visited = { 0: true };

  clearInterval(state.cbt.timerHandle);
  state.cbt.timerHandle = setInterval(() => {
    state.cbt.secondsLeft = Math.max(0, state.cbt.secondsLeft - 1);
    const tEl = document.getElementById("cbt-timer-val");
    if (tEl) tEl.textContent = formatCountdown(state.cbt.secondsLeft);
    if (state.cbt.secondsLeft === 0) {
      finishCbtSession(true);
    }
  }, 1000);

  document.getElementById("cbt-kiosk").style.display = "flex";
  renderCbtKiosk();
}

function formatCountdown(sec) {
  const m = String(Math.floor(sec / 60)).padStart(2, "0");
  const s = String(sec % 60).padStart(2, "0");
  return `00:${m}:${s}`;
}

function isQuestionAnswered(idx) {
  const q = D.cbtQuestions[idx];
  const ans = state.cbt.answers[q.id];
  if (ans === undefined || ans === null) return false;
  if (Array.isArray(ans)) return ans.length > 0;
  if (typeof ans === "object") return Object.keys(ans).length > 0;
  return String(ans).trim().length > 0;
}

function renderCbtKiosk() {
  const kiosk = document.getElementById("cbt-kiosk");
  const ex = D.exams.find((e) => e.id === state.cbt.activeExamId);
  const qs = D.cbtQuestions;
  const idx = state.cbt.currentIdx;
  const q = qs[idx];
  const answeredCount = qs.filter((_, i) => isQuestionAnswered(i)).length;
  const flaggedCount = Object.values(state.cbt.flagged).filter(Boolean).length;

  kiosk.innerHTML = `
    <div class="cbt-topbar">
      <div>
        <div style="font-size:0.72rem;opacity:0.8;">SMP Lab Malang · Mode Kiosk CBT Aman</div>
        <div style="font-weight:800;font-size:0.98rem;">${esc(ex.title)}</div>
      </div>
      <div style="display:flex;align-items:center;gap:0.75rem;flex-wrap:wrap;">
        <span style="font-size:0.76rem;background:rgba(16,185,129,0.2);color:#6ee7b7;padding:0.28rem 0.65rem;border-radius:999px;font-weight:700;">☁️ Tersimpan Otomatis</span>
        <div style="background:#1e293b;padding:0.38rem 0.85rem;border-radius:0.65rem;font-weight:800;font-variant-numeric:tabular-nums;">
          ⏱️ <span id="cbt-timer-val">${formatCountdown(state.cbt.secondsLeft)}</span>
        </div>
        <button class="btn btn-sm" style="background:#334155;color:#fff;border-color:#475569;" onclick="confirmFinishCbt()">Review & Kumpulkan</button>
      </div>
    </div>

    <div class="cbt-body">
      <div class="card" style="display:flex;flex-direction:column;justify-content:space-between;">
        <div>
          <div style="display:flex;justify-content:space-between;align-items:center;gap:0.5rem;margin-bottom:0.85rem;flex-wrap:wrap;">
            <div style="display:flex;align-items:center;gap:0.5rem;">
              <span class="pill status-purple">Soal ${idx + 1} dari ${qs.length}</span>
              <span class="pill status-submitted">${esc(q.typeLabel)}</span>
            </div>
            <button class="btn btn-sm" onclick="openReportQuestionModal('${q.id}')">⚠️ Lapor Masalah Soal</button>
          </div>

          <p style="font-size:0.98rem;font-weight:600;line-height:1.6;margin:0 0 1rem;">${esc(q.prompt)}</p>

          ${
            q.hasDiagram
              ? `<div style="background:#f8fafc;border:1px solid var(--border);border-radius:0.85rem;padding:0.85rem;margin-bottom:1rem;text-align:center;">
                  <svg viewBox="0 0 380 86" width="100%" style="max-width:420px;">
                    <line x1="20" y1="54" x2="360" y2="54" stroke="#334155" stroke-width="2"/>
                    ${[-4, -3, -2, -1, 0, 1, 2, 3, 4, 5]
                      .map((n, i) => {
                        const x = 40 + i * 32;
                        return `<line x1="${x}" y1="48" x2="${x}" y2="60" stroke="#334155" stroke-width="2"/>
                                <text x="${x}" y="76" text-anchor="middle" font-size="11" font-weight="700" fill="#1e293b">${n}</text>`;
                      })
                      .join("")}
                    <path d="M168 48 Q120 20 72 46" fill="none" stroke="#e11d48" stroke-width="2.5" marker-end="url(#arr)"/>
                    <path d="M72 42 Q184 4 296 46" fill="none" stroke="#0284c7" stroke-width="2.5"/>
                    <text x="120" y="25" font-size="10" font-weight="800" fill="#e11d48">−3</text>
                    <text x="186" y="14" font-size="10" font-weight="800" fill="#0284c7">+7 satuan</text>
                  </svg>
                </div>`
              : ""
          }

          ${renderCbtQuestionInput(q)}
        </div>

        <div style="display:flex;justify-content:space-between;align-items:center;gap:0.5rem;flex-wrap:wrap;border-top:1px solid var(--border);padding-top:0.9rem;margin-top:1rem;">
          <div style="display:flex;gap:0.45rem;flex-wrap:wrap;">
            <button class="btn btn-sm" style="background:${state.cbt.flagged[q.id] ? "#fef3c7" : "#fff"};border-color:${state.cbt.flagged[q.id] ? "#d97706" : "var(--border)"};" onclick="toggleCbtFlag('${q.id}')">
              🚩 ${state.cbt.flagged[q.id] ? "Ragu-ragu (Aktif)" : "Tandai Ragu-ragu"}
            </button>
            <button class="btn btn-sm" onclick="clearCbtAnswer('${q.id}')">🧹 Hapus Jawaban</button>
          </div>
          <div style="display:flex;gap:0.45rem;">
            <button class="btn btn-sm" ${idx === 0 ? "disabled" : ""} onclick="gotoCbtQuestion(${idx - 1})">← Sebelumnya</button>
            ${
              idx < qs.length - 1
                ? `<button class="btn btn-primary btn-sm" onclick="gotoCbtQuestion(${idx + 1})">Simpan & Lanjut →</button>`
                : `<button class="btn btn-mint btn-sm" onclick="confirmFinishCbt()">Selesai & Kirim Ujian ✓</button>`
            }
          </div>
        </div>
      </div>

      <aside class="card" style="align-content:start;">
        <h3 class="card-title" style="margin-bottom:0.5rem;">🗺️ Navigasi Nomor Soal</h3>
        <div style="font-size:0.78rem;color:var(--text-secondary);margin-bottom:0.75rem;">
          Terjawab: <strong>${answeredCount}/${qs.length}</strong> · Ragu-ragu: <strong>${flaggedCount}</strong>
        </div>
        <div class="q-map-grid" style="margin-bottom:0.9rem;">
          ${qs
            .map((item, i) => {
              const cls = [
                "q-num-btn",
                i === idx ? "current" : "",
                state.cbt.flagged[item.id] ? "flagged" : isQuestionAnswered(i) ? "answered" : state.cbt.visited[i] ? "visited" : ""
              ].join(" ");
              return `<button class="${cls}" onclick="gotoCbtQuestion(${i})">${i + 1}</button>`;
            })
            .join("")}
        </div>
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:0.4rem;font-size:0.73rem;color:var(--text-secondary);background:#f8fafc;padding:0.7rem;border-radius:0.75rem;">
          <div>🟩 Terjawab</div>
          <div>🟨 Ragu-ragu</div>
          <div>🟦 Belum dijawab</div>
          <div>⬜ Belum dibuka</div>
        </div>
      </aside>
    </div>
  `;
}

function renderCbtQuestionInput(q) {
  const ans = state.cbt.answers[q.id];
  if (q.type === "pg" || q.type === "benar_salah" || q.type === "gambar") {
    return q.options
      .map(
        (opt, i) => `
      <label class="cbt-option ${ans === i ? "selected" : ""}">
        <input type="radio" name="cbt-${q.id}" ${ans === i ? "checked" : ""} onchange="setCbtAnswer('${q.id}', ${i})" />
        <span><strong>${String.fromCharCode(65 + i)}.</strong> ${esc(opt)}</span>
      </label>`
      )
      .join("");
  }
  if (q.type === "pg_kompleks") {
    const arr = Array.isArray(ans) ? ans : [];
    return q.options
      .map(
        (opt, i) => `
      <label class="cbt-option ${arr.includes(i) ? "selected" : ""}">
        <input type="checkbox" ${arr.includes(i) ? "checked" : ""} onchange="toggleCbtMulti('${q.id}', ${i})" />
        <span>${esc(opt)}</span>
      </label>`
      )
      .join("");
  }
  if (q.type === "isian") {
    return `<input class="input" type="text" placeholder="${esc(q.placeholder)}" value="${esc(ans || "")}" oninput="setCbtAnswer('${q.id}', this.value, true)" />`;
  }
  if (q.type === "esai") {
    return `<textarea class="textarea" rows="5" placeholder="${esc(q.placeholder)}" oninput="setCbtAnswer('${q.id}', this.value, true)">${esc(ans || "")}</textarea>`;
  }
  if (q.type === "menjodohkan") {
    const mapAns = typeof ans === "object" && ans ? ans : {};
    return q.pairs
      .map(
        (p, i) => `
      <div style="display:flex;align-items:center;justify-content:space-between;gap:0.75rem;padding:0.65rem 0.8rem;border:1px solid var(--border);border-radius:0.75rem;margin-bottom:0.5rem;flex-wrap:wrap;">
        <span style="font-weight:700;font-size:0.86rem;">${esc(p.left)}</span>
        <select class="select" style="max-width:220px;" onchange="setCbtPair('${q.id}', ${i}, this.value)">
          <option value="">-- Pilih pasangan --</option>
          ${p.choices.map((c) => `<option value="${esc(c)}" ${mapAns[i] === c ? "selected" : ""}>${esc(c)}</option>`).join("")}
        </select>
      </div>`
      )
      .join("");
  }
  return `
    <div style="border:1px dashed var(--border-strong);border-radius:0.85rem;padding:1rem;background:#f8fafc;">
      <input type="file" class="input" onchange="setCbtAnswer('${q.id}', this.files[0]?.name || 'Foto_Coretan.jpg')" />
      ${ans ? `<div style="font-size:0.8rem;color:var(--siswa-mint);font-weight:700;margin-top:0.5rem;">✅ Terunggah: ${esc(ans)}</div>` : ""}
    </div>`;
}

function setCbtAnswer(qId, val, silent = false) {
  state.cbt.answers[qId] = val;
  if (!silent) renderCbtKiosk();
}

function toggleCbtMulti(qId, optIdx) {
  const arr = Array.isArray(state.cbt.answers[qId]) ? [...state.cbt.answers[qId]] : [];
  const pos = arr.indexOf(optIdx);
  if (pos >= 0) arr.splice(pos, 1);
  else arr.push(optIdx);
  state.cbt.answers[qId] = arr;
  renderCbtKiosk();
}

function setCbtPair(qId, pairIdx, val) {
  const cur = typeof state.cbt.answers[qId] === "object" && state.cbt.answers[qId] ? { ...state.cbt.answers[qId] } : {};
  if (val) cur[pairIdx] = val;
  else delete cur[pairIdx];
  state.cbt.answers[qId] = cur;
}

function toggleCbtFlag(qId) {
  state.cbt.flagged[qId] = !state.cbt.flagged[qId];
  renderCbtKiosk();
}

function clearCbtAnswer(qId) {
  delete state.cbt.answers[qId];
  renderCbtKiosk();
}

function gotoCbtQuestion(idx) {
  state.cbt.currentIdx = idx;
  state.cbt.visited[idx] = true;
  renderCbtKiosk();
}

function openReportQuestionModal(qId) {
  openModal(
    "Laporkan Masalah Soal",
    `
      <p style="font-size:0.84rem;color:var(--text-secondary);margin-top:0;">Laporan akan tercatat pada audit ujian untuk diperiksa guru/pengawas tanpa menghentikan timer.</p>
      <div class="field">
        <label>Kendala pada soal ${esc(qId.toUpperCase())}</label>
        <textarea id="q-report-txt" class="textarea" rows="3" placeholder="Contoh: Gambar tidak muncul jelas atau tidak ada opsi jawaban tepat..."></textarea>
      </div>
      <div style="display:flex;justify-content:flex-end;gap:0.5rem;">
        <button class="btn" onclick="closeModal()">Batal</button>
        <button class="btn btn-primary" onclick="closeModal();showToast('Laporan kendala soal terkirim ke pengawas!', '📩')">Kirim Laporan</button>
      </div>
    `
  );
}

function confirmFinishCbt() {
  const qs = D.cbtQuestions;
  const answered = qs.filter((_, i) => isQuestionAnswered(i)).length;
  const flagged = Object.values(state.cbt.flagged).filter(Boolean).length;
  openModal(
    "Konfirmasi Mengakhiri Ujian",
    `
      <div class="banner ${answered < qs.length ? "banner-warn" : "banner-safe"}" style="margin-bottom:0.85rem;">
        <span>${answered < qs.length ? "⚠️" : "✅"}</span>
        <span>Kamu sudah menjawab <strong>${answered} dari ${qs.length} soal</strong>${flagged ? ` dan menandai <strong>${flagged} soal ragu-ragu</strong>` : ""}.</span>
      </div>
      <p style="font-size:0.84rem;color:var(--text-secondary);">Setelah dikirim, jawaban tidak dapat diubah lagi. Soal esai dan upload akan dinilai oleh guru terlebih dahulu.</p>
      <div style="display:flex;justify-content:flex-end;gap:0.5rem;margin-top:1rem;">
        <button class="btn" onclick="closeModal()">Kembali ke Soal</button>
        <button class="btn btn-mint" onclick="closeModal();finishCbtSession(false)">Ya, Kirim Ujian Sekarang</button>
      </div>
    `
  );
}

function finishCbtSession(autoTimeUp) {
  clearInterval(state.cbt.timerHandle);
  const qs = D.cbtQuestions;
  let autoCorrect = 0;
  let autoTotal = 0;

  const details = qs.map((q) => {
    const ans = state.cbt.answers[q.id];
    let ok = null;
    if (q.type === "pg" || q.type === "benar_salah" || q.type === "gambar") {
      autoTotal++;
      ok = ans === q.correct;
      if (ok) autoCorrect++;
    } else if (q.type === "pg_kompleks") {
      autoTotal++;
      const aArr = Array.isArray(ans) ? [...ans].sort().join(",") : "";
      const cArr = [...q.correct].sort().join(",");
      ok = aArr === cArr;
      if (ok) autoCorrect++;
    } else if (q.type === "isian") {
      autoTotal++;
      ok = String(ans || "").trim() === q.correctText;
      if (ok) autoCorrect++;
    } else if (q.type === "menjodohkan") {
      autoTotal++;
      const mapAns = ans || {};
      ok = q.pairs.every((p, i) => mapAns[i] === p.correct);
      if (ok) autoCorrect++;
    }
    return { q, ok };
  });

  const ex = D.exams.find((e) => e.id === state.cbt.activeExamId);
  if (ex) {
    ex.attemptsUsed = Math.min(ex.maxAttempts, ex.attemptsUsed + 1);
    ex.status = "Selesai (Menunggu Koreksi Esai)";
  }

  state.cbt.finishedResult = {
    examTitle: ex?.title || "Ujian CBT",
    autoCorrect,
    autoTotal,
    autoPercent: Math.round((autoCorrect / Math.max(1, autoTotal)) * 100),
    details,
    submittedAt: "14 Des 2026 · " + new Date().toTimeString().slice(0, 5) + " WIB",
    autoTimeUp
  };
  state.cbt.activeExamId = null;
  document.getElementById("cbt-kiosk").style.display = "none";
  showToast(autoTimeUp ? "Waktu habis! Ujian otomatis dikirim." : "Ujian berhasil dikirim!", "🎓");
  navigate("cbt");
}

function renderCbtResultCard(res) {
  return `
    <div class="card" style="border-color:#a7f3d0;">
      <div class="card-header">
        <div>
          <span class="pill status-graded">✅ Selesai Dikirim · ${esc(res.submittedAt)}</span>
          <h3 class="card-title" style="margin-top:0.35rem;">Hasil & Pembahasan: ${esc(res.examTitle)}</h3>
        </div>
        <div style="text-align:right;">
          <div style="font-size:0.74rem;color:var(--text-muted);">Skor Otomatis (Objektif)</div>
          <div style="font-size:1.45rem;font-weight:800;color:var(--siswa-mint);">${res.autoCorrect}/${res.autoTotal} (${res.autoPercent}%)</div>
        </div>
      </div>
      <div class="banner banner-warn" style="margin-bottom:0.85rem;">
        <span>⏳</span>
        <span>Sesuai aturan evaluasi, nilai akhir resmi dipublikasikan setelah guru selesai mengoreksi soal <strong>Esai & Upload Jawaban</strong>.</span>
      </div>
      <div class="grid" style="gap:0.55rem;">
        ${res.details
          .map(
            (d, i) => `
          <div style="border:1px solid var(--border);border-radius:0.8rem;padding:0.75rem;font-size:0.82rem;">
            <div style="display:flex;justify-content:space-between;gap:0.5rem;margin-bottom:0.25rem;">
              <strong>Soal ${i + 1} (${esc(d.q.typeLabel)})</strong>
              <span class="pill ${d.ok === true ? "status-graded" : d.ok === false ? "status-late" : "status-doing"}">
                ${d.ok === true ? "Benar" : d.ok === false ? "Perlu Diulang" : "Diperiksa Guru"}
              </span>
            </div>
            <div style="color:var(--text-secondary);"><strong>Pembahasan:</strong> ${esc(d.q.explanation)}</div>
          </div>`
          )
          .join("")}
      </div>
    </div>`;
}

// ---------------- 5. Menu Jadwal & Kalender ----------------

function renderJadwal() {
  const cats = ["Semua", "Tugas", "Ujian", "Praktik", "Ekskul", "Kegiatan", "Libur"];
  const events = D.calendarEvents.filter((e) => state.calendarFilter === "Semua" || e.category === state.calendarFilter);

  let body = "";
  if (state.scheduleView === "harian") {
    body = `
      <div class="card">
        <h3 class="card-title" style="margin-bottom:0.75rem;">Jadwal Hari Ini (Senin, 14 Desember 2026)</h3>
        ${D.scheduleToday
          .map(
            (r) => `
          <div style="display:flex;justify-content:space-between;align-items:center;border:1px solid var(--border);border-radius:0.85rem;padding:0.8rem 1rem;margin-bottom:0.55rem;flex-wrap:wrap;gap:0.5rem;">
            <div>
              <div style="font-weight:800;">${esc(r.time)} · ${esc(r.subject)}</div>
              <div style="font-size:0.78rem;color:var(--text-muted);">${esc(r.teacher)} · ${esc(r.room)}</div>
            </div>
            <span class="pill status-submitted">${esc(r.status)}</span>
          </div>`
          )
          .join("")}
      </div>`;
  } else if (state.scheduleView === "mingguan") {
    const days = Object.keys(D.weeklyTimetable);
    body = `
      <div class="grid" style="grid-template-columns:repeat(auto-fit,minmax(210px,1fr));">
        ${days
          .map(
            (day) => `
          <div class="card" style="padding:0.9rem;">
            <h3 style="margin:0 0 0.65rem;font-size:0.95rem;font-weight:800;">${day}</h3>
            <div class="grid" style="gap:0.5rem;">
              ${D.weeklyTimetable[day]
                .map(
                  (slot) => `
                <div style="background:${slot.color};color:${slot.text};border-radius:0.75rem;padding:0.6rem 0.7rem;font-size:0.78rem;">
                  <div style="font-weight:800;">${esc(slot.title)}</div>
                  <div style="font-size:0.72rem;opacity:0.9;">${esc(slot.time)}</div>
                  <div style="font-size:0.72rem;opacity:0.85;">${esc(slot.room)} · ${esc(slot.teacher)}</div>
                </div>`
                )
                .join("")}
            </div>
          </div>`
          )
          .join("")}
      </div>`;
  } else {
    const dayNames = ["Min", "Sen", "Sel", "Rab", "Kam", "Jum", "Sab"];
    const cells = [];
    // Des 2026 starts Tuesday -> 2 blank cells (Sun, Mon)
    for (let b = 0; b < 2; b++) cells.push(`<div class="cal-cell" style="background:#f8fafc;opacity:0.5;"></div>`);
    for (let d = 1; d <= 31; d++) {
      const dayEvs = events.filter((e) => e.day === d);
      cells.push(`
        <div class="cal-cell ${d === 14 ? "today" : ""}">
          <div style="font-size:0.75rem;font-weight:800;">${d}${d === 14 ? " · Hari ini" : ""}</div>
          ${dayEvs
            .map(
              (ev) => `<div class="cal-event-dot" style="background:${ev.color};color:${ev.text};" onclick="openCalendarEventModal(${ev.day}, '${esc(ev.title)}')">${esc(ev.title)}</div>`
            )
            .join("")}
        </div>`);
    }
    body = `
      <div class="card">
        <div class="card-header">
          <h3 class="card-title">Kalender Akademik · Desember 2026</h3>
          <div style="display:flex;gap:0.35rem;flex-wrap:wrap;">
            ${cats.map((c) => `<button class="tab-btn ${state.calendarFilter === c ? "active" : ""}" style="min-height:32px;padding:0.25rem 0.6rem;font-size:0.74rem;" onclick="state.calendarFilter='${c}';renderCurrentPage()">${c}</button>`).join("")}
          </div>
        </div>
        <div class="calendar-grid">
          ${dayNames.map((n) => `<div class="cal-head">${n}</div>`).join("")}
          ${cells.join("")}
        </div>
      </div>`;
  }

  return `
    <div class="card-header">
      <div>
        <h1 style="margin:0;font-size:1.35rem;font-weight:800;">📅 Jadwal & Kalender Akademik</h1>
        <p class="card-subtitle">Jadwal diambil otomatis dari Modul Akademik (Read-only · Siswa tidak mengubah jadwal sendiri).</p>
      </div>
      <div style="display:flex;gap:0.4rem;">
        <button class="tab-btn ${state.scheduleView === "harian" ? "active" : ""}" onclick="state.scheduleView='harian';renderCurrentPage()">Harian</button>
        <button class="tab-btn ${state.scheduleView === "mingguan" ? "active" : ""}" onclick="state.scheduleView='mingguan';renderCurrentPage()">Mingguan</button>
        <button class="tab-btn ${state.scheduleView === "bulanan" ? "active" : ""}" onclick="state.scheduleView='bulanan';renderCurrentPage()">Bulanan</button>
      </div>
    </div>
    ${body}
    <div class="card" style="margin-top:1rem;">
      <h3 class="card-title" style="margin-bottom:0.65rem;">📌 Agenda & Tenggat Terdekat</h3>
      <div class="grid grid-3">
        ${events
          .slice(0, 6)
          .map(
            (ev) => `
          <div style="border:1px solid var(--border);border-radius:0.85rem;padding:0.75rem;cursor:pointer;" onclick="openCalendarEventModal(${ev.day}, '${esc(ev.title)}')">
            <span class="pill" style="background:${ev.color};color:${ev.text};">${esc(ev.category)} · ${ev.day} Des</span>
            <div style="font-weight:800;font-size:0.86rem;margin-top:0.35rem;">${esc(ev.title)}</div>
            <div style="font-size:0.75rem;color:var(--text-muted);margin-top:0.2rem;">Klik untuk detail →</div>
          </div>`
          )
          .join("")}
      </div>
    </div>
  `;
}

function openCalendarEventModal(day, title) {
  const ev = D.calendarEvents.find((e) => e.day === day && e.title === title);
  if (!ev) return;
  openModal(
    `${ev.category}: ${ev.title}`,
    `<p style="font-size:0.86rem;"><strong>Tanggal:</strong> ${ev.day} Desember 2026</p>
     <p style="font-size:0.86rem;color:var(--text-secondary);">${esc(ev.detail)}</p>
     <div style="text-align:right;"><button class="btn btn-primary" onclick="closeModal()">Tutup</button></div>`
  );
}

// ---------------- 6. Menu Nilai & Progres Belajar ----------------

function renderNilai() {
  return `
    <div class="card-header">
      <div>
        <h1 style="margin:0;font-size:1.35rem;font-weight:800;">📊 Nilai & Progres Belajar Saya</h1>
        <p class="card-subtitle">Data pribadi siswa (${esc(D.student.name)}) · Tanpa leaderboard publik agar aman & membangun.</p>
      </div>
      <button class="btn btn-sm" onclick="navigate('dokumen')">📄 Lihat E-Rapor Terbit</button>
    </div>

    <div class="banner banner-safe" style="margin-bottom:1rem;">
      <span>🔒</span>
      <span><strong>Privasi & Integritas Nilai:</strong> Kamu hanya melihat datamu sendiri. Nilai resmi rapor tetap dikelola dan divalidasi oleh Modul Akademik.</span>
    </div>

    <div class="grid grid-3" style="margin-bottom:1rem;">
      <div class="card">
        <div style="font-size:0.78rem;font-weight:700;color:var(--text-muted);">Rata-rata Keseluruhan</div>
        <div style="font-size:1.85rem;font-weight:800;color:var(--siswa-indigo);">${D.grades.overallAvg}</div>
        <div style="font-size:0.76rem;color:var(--siswa-mint);font-weight:700;">↗ Naik +2.1 poin dibanding bulan lalu</div>
      </div>
      <div class="card">
        <div style="font-size:0.78rem;font-weight:700;color:var(--text-muted);">Tingkat Penyelesaian Materi</div>
        <div style="font-size:1.85rem;font-weight:800;color:var(--siswa-mint);">${D.grades.completionRate}%</div>
        <div style="font-size:0.76rem;color:var(--text-secondary);">Aktif menyelesaikan modul tiap pekan</div>
      </div>
      <div class="card">
        <div style="font-size:0.78rem;font-weight:700;color:var(--text-muted);">Pengumpulan Tugas Tepat Waktu</div>
        <div style="font-size:1.85rem;font-weight:800;color:var(--siswa-sky);">${D.grades.onTimeRate}%</div>
        <div style="font-size:0.76rem;color:var(--text-secondary);">Konsisten sebelum tenggat</div>
      </div>
    </div>

    <div class="grid grid-2">
      ${D.grades.bySubject
        .map(
          (g) => `
        <div class="card">
          <div class="card-header">
            <div>
              <h2 class="card-title">${esc(g.subject)}</h2>
              <p class="card-subtitle">${esc(g.teacher)} · ${esc(D.student.semester)}</p>
            </div>
            <div style="text-align:right;">
              <div style="font-size:0.7rem;color:var(--text-muted);font-weight:700;">Nilai Terpublikasi</div>
              <div style="font-size:1.45rem;font-weight:800;color:var(--siswa-indigo);">${g.finalScore}</div>
            </div>
          </div>

          <div class="table-wrap" style="margin-bottom:0.75rem;">
            <table class="data-table">
              <thead><tr><th>Komponen</th><th>Bobot</th><th>Nilai</th><th>Status</th></tr></thead>
              <tbody>
                ${g.components
                  .map(
                    (c) => `
                  <tr>
                    <td><strong>${esc(c.name)}</strong><br/><span style="font-size:0.72rem;color:var(--text-muted);">${esc(c.kind)}</span></td>
                    <td>${esc(c.weight)}</td>
                    <td><strong>${c.score ?? "—"}</strong></td>
                    <td><span class="pill ${c.score !== null ? "status-graded" : "status-doing"}">${esc(c.status)}</span></td>
                  </tr>`
                  )
                  .join("")}
              </tbody>
            </table>
          </div>

          <div style="background:#f0f9ff;border:1px solid #bae6fd;border-radius:0.8rem;padding:0.7rem 0.85rem;font-size:0.8rem;color:#0c4a6e;">
            💡 <strong>Rekomendasi Belajar:</strong> ${esc(g.recommendation)}
          </div>
        </div>`
        )
        .join("")}
    </div>
  `;
}

// ---------------- 7. Menu Diskusi & Pesan ----------------

function renderDiskusi() {
  const activeThread = D.discussions.find((d) => d.id === state.selectedThreadId) || D.discussions[0];
  const activeMsg = D.privateMessages.find((m) => m.id === state.selectedMsgId) || D.privateMessages[0];

  return `
    <div class="card-header">
      <div>
        <h1 style="margin:0;font-size:1.35rem;font-weight:800;">💬 Diskusi & Pesan</h1>
        <p class="card-subtitle">Forum belajar per mata pelajaran & komunikasi aman terbatas dengan guru/wali kelas.</p>
      </div>
      ${state.discussionTab === "forum" ? `<button class="btn btn-primary btn-sm" onclick="openNewThreadModal()">+ Buat Pertanyaan Baru</button>` : ""}
    </div>

    <div class="tabs">
      <button class="tab-btn ${state.discussionTab === "forum" ? "active" : ""}" onclick="state.discussionTab='forum';renderCurrentPage()">Forum Diskusi Mapel</button>
      <button class="tab-btn ${state.discussionTab === "pesan" ? "active" : ""}" onclick="state.discussionTab='pesan';renderCurrentPage()">Pesan Pribadi ke Guru</button>
    </div>

    ${
      state.discussionTab === "forum"
        ? `
        <div class="split-layout">
          <div class="split-list">
            ${D.discussions
              .map(
                (t) => `
              <div class="list-item-card ${activeThread.id === t.id ? "active" : ""}" onclick="selectThread('${t.id}')">
                <div style="display:flex;justify-content:space-between;gap:0.35rem;margin-bottom:0.25rem;">
                  <span class="pill ${t.locked ? "status-todo" : "status-submitted"}">${t.pinned ? "📌 Disematkan" : t.locked ? "🔒 Dikunci" : "Aktif"}</span>
                  ${t.unread ? `<span class="nav-badge danger">${t.unread} baru</span>` : ""}
                </div>
                <div style="font-weight:800;font-size:0.86rem;">${esc(t.title)}</div>
                <div style="font-size:0.74rem;color:var(--text-muted);margin-top:0.2rem;">${esc(t.subjectName)} · ${t.replies.length} balasan</div>
              </div>`
              )
              .join("")}
          </div>

          <div class="card">
            <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:0.6rem;margin-bottom:0.7rem;flex-wrap:wrap;">
              <div>
                <span class="pill status-submitted">${esc(activeThread.subjectName)}</span>
                <h2 style="margin:0.35rem 0 0.2rem;font-size:1.1rem;font-weight:800;">${esc(activeThread.title)}</h2>
                <div style="font-size:0.75rem;color:var(--text-muted);">Oleh ${esc(activeThread.author)} · ${esc(activeThread.time)}</div>
              </div>
              <button class="btn btn-sm" onclick="showToast('Konten ditandai untuk ditinjau moderator guru.', '🚩')">🚩 Laporkan Konten</button>
            </div>

            <div style="background:#f8fafc;border:1px solid var(--border);border-radius:0.85rem;padding:0.9rem;font-size:0.86rem;margin-bottom:0.9rem;">
              ${esc(activeThread.body)}
            </div>

            <div class="grid" style="gap:0.65rem;margin-bottom:0.95rem;">
              ${activeThread.replies
                .map(
                  (r) => `
                <div style="border:1px solid ${r.isOfficial ? "#a7f3d0" : "var(--border)"};background:${r.isOfficial ? "#ecfdf5" : "#fff"};border-radius:0.85rem;padding:0.8rem 0.95rem;">
                  <div style="display:flex;justify-content:space-between;align-items:center;gap:0.5rem;margin-bottom:0.3rem;flex-wrap:wrap;">
                    <div style="display:flex;align-items:center;gap:0.4rem;">
                      <strong>${esc(r.author)}</strong>
                      ${r.isOfficial ? `<span class="pill status-graded">✅ Jawaban Resmi Guru</span>` : `<span class="pill status-todo">${esc(r.role)}</span>`}
                    </div>
                    <span style="font-size:0.72rem;color:var(--text-muted);">${esc(r.time)}</span>
                  </div>
                  <div style="font-size:0.84rem;line-height:1.5;">${esc(r.text)}</div>
                  ${r.attachment ? `<div style="margin-top:0.45rem;"><button class="btn btn-sm" onclick="showToast('Membuka lampiran ${esc(r.attachment)}','🖼️')">🖼️ ${esc(r.attachment)}</button></div>` : ""}
                </div>`
                )
                .join("")}
            </div>

            ${
              activeThread.locked
                ? `<div class="banner banner-warn"><span>🔒</span><span>Diskusi ini telah dikunci oleh guru karena pembahasan sudah final.</span></div>`
                : `<div style="display:flex;gap:0.5rem;">
                    <input id="reply-input" class="input" placeholder="Tulis komentar atau pertanyaan lanjutan yang sopan..." />
                    <button class="btn btn-primary" onclick="postForumReply('${activeThread.id}')">Kirim</button>
                  </div>`
            }
          </div>
        </div>`
        : `
        <div class="banner banner-info" style="margin-bottom:1rem;">
          <span>🛡️</span>
          <span><strong>Kebijakan Keamanan SMP & SISTLABUM:</strong> Pesan pribadi dibatasi hanya kepada guru/wali kelas/konselor berwenang dan tercatat dalam audit moderasi sekolah (bukan chat bebas antarsiswa).</span>
        </div>
        <div class="split-layout">
          <div class="split-list">
            ${D.privateMessages
              .map(
                (m) => `
              <div class="list-item-card ${activeMsg.id === m.id ? "active" : ""}" onclick="state.selectedMsgId='${m.id}';mMarkRead('${m.id}');renderCurrentPage()">
                <div style="font-weight:800;font-size:0.85rem;">${esc(m.recipient)}</div>
                <div style="font-size:0.78rem;color:var(--text-secondary);margin-top:0.2rem;">${esc(m.subject)}</div>
                ${m.unread ? `<span class="pill status-doing" style="margin-top:0.35rem;">Pesan Baru</span>` : ""}
              </div>`
              )
              .join("")}
          </div>
          <div class="card">
            <h3 class="card-title" style="margin-bottom:0.2rem;">${esc(activeMsg.recipient)}</h3>
            <p class="card-subtitle" style="margin-bottom:0.85rem;">Topik: ${esc(activeMsg.subject)}</p>
            <div style="display:flex;flex-direction:column;gap:0.55rem;margin-bottom:0.9rem;">
              ${activeMsg.messages
                .map(
                  (msg) => `
                <div style="align-self:${msg.from === "student" ? "flex-end" : "flex-start"};max-width:80%;background:${msg.from === "student" ? "#eef2ff" : "#f8fafc"};border:1px solid var(--border);border-radius:0.85rem;padding:0.65rem 0.85rem;font-size:0.84rem;">
                  <div>${esc(msg.text)}</div>
                  <div style="font-size:0.7rem;color:var(--text-muted);margin-top:0.25rem;">${esc(msg.time)}</div>
                </div>`
                )
                .join("")}
            </div>
            <div style="display:flex;gap:0.5rem;">
              <input id="pm-input" class="input" placeholder="Tulis pesan sopan kepada guru..." />
              <button class="btn btn-primary" onclick="sendPrivateMsg('${activeMsg.id}')">Kirim</button>
            </div>
          </div>
        </div>`
    }
  `;
}

function selectThread(id) {
  state.selectedThreadId = id;
  const t = D.discussions.find((d) => d.id === id);
  if (t) t.unread = 0;
  renderSidebar();
  renderCurrentPage();
}

function mMarkRead(id) {
  const m = D.privateMessages.find((x) => x.id === id);
  if (m) m.unread = false;
  renderSidebar();
}

function postForumReply(threadId) {
  const txt = document.getElementById("reply-input")?.value.trim();
  if (!txt) return;
  const t = D.discussions.find((d) => d.id === threadId);
  t.replies.push({
    id: "rep-" + Date.now(),
    author: `${D.student.name} (${D.student.className})`,
    role: "Siswa",
    isOfficial: false,
    time: "Baru saja",
    text: txt
  });
  D.student.activityPoints += 5;
  showToast("Balasan diskusi terkirim (+5 poin aktivitas)!", "💬");
  renderCurrentPage();
}

function sendPrivateMsg(msgId) {
  const txt = document.getElementById("pm-input")?.value.trim();
  if (!txt) return;
  const m = D.privateMessages.find((x) => x.id === msgId);
  m.messages.push({ from: "student", time: "Baru saja", text: txt });
  showToast("Pesan terkirim ke guru (tercatat audit moderasi).", "📩");
  renderCurrentPage();
}

function openNewThreadModal() {
  openModal(
    "Buat Pertanyaan Diskusi Baru",
    `
      <div class="field">
        <label>Mata Pelajaran</label>
        <select id="nt-subj" class="select">
          ${D.subjects.map((s) => `<option value="${s.id}">${esc(s.name)}</option>`).join("")}
        </select>
      </div>
      <div class="field">
        <label>Judul Pertanyaan</label>
        <input id="nt-title" class="input" placeholder="Tuliskan topik pertanyaanmu..."/>
      </div>
      <div class="field">
        <label>Detail Pertanyaan</label>
        <textarea id="nt-body" class="textarea" rows="4" placeholder="Jelaskan bagian materi yang belum kamu pahami..."></textarea>
      </div>
      <div style="display:flex;justify-content:flex-end;gap:0.5rem;">
        <button class="btn" onclick="closeModal()">Batal</button>
        <button class="btn btn-primary" onclick="createNewThread()">Terbitkan Pertanyaan</button>
      </div>
    `
  );
}

function createNewThread() {
  const sId = document.getElementById("nt-subj").value;
  const title = document.getElementById("nt-title").value.trim();
  const body = document.getElementById("nt-body").value.trim();
  if (!title || !body) {
    showToast("Mohon isi judul dan pertanyaan.", "⚠️");
    return;
  }
  const subj = D.subjects.find((s) => s.id === sId);
  const newId = "disc-" + Date.now();
  D.discussions.unshift({
    id: newId,
    subjectId: sId,
    subjectName: subj.name,
    title,
    author: `${D.student.name} (${D.student.className})`,
    time: "Baru saja",
    pinned: false,
    locked: false,
    unread: 0,
    body,
    replies: []
  });
  state.selectedThreadId = newId;
  closeModal();
  showToast("Pertanyaan berhasil diterbitkan di forum!", "✅");
  renderCurrentPage();
}

// ---------------- 8. Menu Pengumuman ----------------

function renderPengumuman() {
  const cats = ["Semua", "Sekolah", "Akademik", "Kelas", "Mata pelajaran", "Kesiswaan", "Kegiatan"];
  const list = D.announcements.filter((a) => state.announcementCat === "Semua" || a.category === state.announcementCat);

  return `
    <div class="card-header">
      <div>
        <h1 style="margin:0;font-size:1.35rem;font-weight:800;">📢 Pengumuman Resmi</h1>
        <p class="card-subtitle">Informasi terkurasi dari Admin Sekolah, Kurikulum, Wali Kelas, Guru Mapel, Kesiswaan & Panitia.</p>
      </div>
    </div>
    <div class="tabs">
      ${cats.map((c) => `<button class="tab-btn ${state.announcementCat === c ? "active" : ""}" onclick="state.announcementCat='${c}';renderCurrentPage()">${c}</button>`).join("")}
    </div>
    <div class="grid grid-2">
      ${list
        .map(
          (a) => `
        <div class="card" style="border-left:4px solid ${a.priority === "Penting" ? "var(--siswa-coral)" : "var(--siswa-indigo)"};background:${a.read ? "#fff" : "#f8fafc"};">
          <div style="display:flex;justify-content:space-between;align-items:center;gap:0.4rem;flex-wrap:wrap;margin-bottom:0.4rem;">
            <div style="display:flex;gap:0.35rem;">
              <span class="pill status-submitted">${esc(a.category)}</span>
              ${a.priority === "Penting" ? `<span class="pill status-late">Prioritas Tinggi</span>` : ""}
            </div>
            <span style="font-size:0.73rem;color:var(--text-muted);">${esc(a.date)} · Berlaku s.d. ${esc(a.validUntil)}</span>
          </div>
          <h3 style="margin:0 0 0.35rem;font-size:1rem;font-weight:800;">${esc(a.title)}</h3>
          <p style="font-size:0.84rem;color:var(--text-secondary);line-height:1.55;margin:0 0 0.7rem;">${esc(a.body)}</p>
          <div style="display:flex;justify-content:space-between;align-items:center;gap:0.5rem;flex-wrap:wrap;">
            <span style="font-size:0.75rem;color:var(--text-muted);">Penerbit: <strong>${esc(a.publisher)}</strong></span>
            <div style="display:flex;gap:0.4rem;">
              ${a.attachment ? `<button class="btn btn-sm" onclick="showToast('Mengunduh ${esc(a.attachment)}','📎')">📎 Lampiran</button>` : ""}
              <button class="btn btn-sm ${a.read ? "" : "btn-primary"}" onclick="toggleAnnRead('${a.id}')">${a.read ? "✓ Sudah Dibaca" : "Tandai Dibaca"}</button>
            </div>
          </div>
        </div>`
        )
        .join("")}
    </div>
  `;
}

function toggleAnnRead(id) {
  const a = D.announcements.find((x) => x.id === id);
  if (a) a.read = !a.read;
  renderSidebar();
  renderCurrentPage();
}

// ---------------- 9. Program Khusus SISTLABUM (Gap Integration) ----------------

function renderProgramKhusus() {
  const prog = D.programs[state.program];
  return `
    <div class="card-header">
      <div>
        <h1 style="margin:0;font-size:1.35rem;font-weight:800;">🌟 ${esc(prog.summaryTitle)}</h1>
        <p class="card-subtitle">Integrasi modul khusus SISTLABUM (ubah jenis program melalui pemilih di pojok kanan atas untuk simulasi).</p>
      </div>
      <span class="pill status-graded">${esc(prog.badge)}</span>
    </div>

    <div class="card" style="margin-bottom:1rem;background:linear-gradient(135deg,#eef2ff,#ecfdf5);">
      <div style="font-weight:800;font-size:1.05rem;margin-bottom:0.25rem;">${esc(prog.theme)}</div>
      <div style="font-size:0.82rem;color:var(--text-secondary);margin-bottom:0.7rem;">Pembimbing / Fasilitator: <strong>${esc(prog.mentor)}</strong></div>
      <div class="progress-track light"><div class="progress-fill mint" style="width:${prog.progress}%"></div></div>
      <div style="font-size:0.78rem;font-weight:700;margin-top:0.35rem;">Capaian Semester: ${prog.progress}%</div>
    </div>

    <div class="grid grid-2">
      ${prog.milestones
        .map(
          (m) => `
        <div class="card">
          <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:0.35rem;">
            <span class="pill ${m.status.includes("Selesai") || m.status.includes("Mumtaz") || m.status.includes("Jayyid") ? "status-graded" : m.status === "Berlangsung" ? "status-doing" : "status-todo"}">${esc(m.status)}</span>
            <span style="font-size:0.75rem;color:var(--text-muted);">${esc(m.date)}</span>
          </div>
          <div style="font-weight:800;font-size:0.95rem;">${esc(m.title)}</div>
        </div>`
        )
        .join("")}
    </div>
  `;
}

// ---------------- 10. Menu Kehadiran & Perizinan ----------------

function renderKehadiran() {
  const s = D.attendance.summary;
  const labelMap = { H: "Hadir", S: "Sakit", I: "Izin", T: "Terlambat", A: "Alpa", L: "Libur" };

  return `
    <div class="card-header">
      <div>
        <h1 style="margin:0;font-size:1.35rem;font-weight:800;">🗓️ Kehadiran & Perizinan Siswa</h1>
        <p class="card-subtitle">Terintegrasi langsung dengan modul Absensi · Siswa tidak dapat mengubah status kehadiran sendiri.</p>
      </div>
      <button class="btn btn-primary btn-sm" onclick="openPermissionModal()">+ Ajukan Izin / Koreksi</button>
    </div>

    <div class="grid grid-6" style="margin-bottom:1rem;">
      <div class="card"><div class="stat-label">Hadir</div><div class="stat-val" style="color:var(--siswa-mint);">${s.hadir}</div></div>
      <div class="card"><div class="stat-label">Sakit</div><div class="stat-val" style="color:var(--siswa-sky);">${s.sakit}</div></div>
      <div class="card"><div class="stat-label">Izin</div><div class="stat-val" style="color:var(--siswa-grape);">${s.izin}</div></div>
      <div class="card"><div class="stat-label">Alpa</div><div class="stat-val" style="color:var(--siswa-coral);">${s.alpa}</div></div>
      <div class="card"><div class="stat-label">Terlambat</div><div class="stat-val" style="color:var(--siswa-sun);">${s.terlambat}</div></div>
      <div class="card"><div class="stat-label">Persentase</div><div class="stat-val" style="color:var(--siswa-indigo);">${s.persentase}%</div></div>
    </div>

    <div class="grid grid-dash">
      <div class="card">
        <div class="card-header">
          <div>
            <h2 class="card-title">Heatmap Kehadiran Bulan Desember 2026</h2>
            <p class="card-subtitle">Tampilan bulanan ramah layar HP (Mobile-First)</p>
          </div>
        </div>
        <div class="heatmap-grid" style="margin-bottom:0.85rem;">
          ${D.attendance.decemberCalendar
            .map(
              (d) => `<div class="heat-day heat-${d.status}" title="${d.day} Des: ${labelMap[d.status]}">
                        <span>${d.day}</span>
                        <span style="font-size:0.65rem;opacity:0.85;">${d.status}</span>
                      </div>`
            )
            .join("")}
        </div>
        <div style="display:flex;gap:0.6rem;flex-wrap:wrap;font-size:0.75rem;">
          <span class="pill heat-H">H: Hadir</span>
          <span class="pill heat-S">S: Sakit</span>
          <span class="pill heat-I">I: Izin</span>
          <span class="pill heat-T">T: Terlambat</span>
          <span class="pill heat-A">A: Alpa</span>
          <span class="pill heat-L">L: Libur / Mendatang</span>
        </div>
      </div>

      <div class="card">
        <h2 class="card-title" style="margin-bottom:0.7rem;">Ringkasan Proporsi Semester</h2>
        <div style="display:flex;align-items:center;gap:1rem;margin-bottom:1rem;">
          <svg viewBox="0 0 120 120" width="110" height="110">
            <circle cx="60" cy="60" r="46" fill="none" stroke="#e2e8f0" stroke-width="16"/>
            <circle cx="60" cy="60" r="46" fill="none" stroke="#10b981" stroke-width="16" stroke-dasharray="266 289" transform="rotate(-90 60 60)"/>
            <text x="60" y="65" text-anchor="middle" font-size="18" font-weight="800" fill="#0f172a">${s.persentase}%</text>
          </svg>
          <div style="font-size:0.82rem;line-height:1.6;">
            <div>🟢 Hadir: <strong>${s.hadir} hari</strong></div>
            <div>🔵 Sakit / Izin: <strong>${s.sakit + s.izin} hari</strong></div>
            <div>🟡 Terlambat: <strong>${s.terlambat} kali</strong></div>
            <div>🔴 Alpa: <strong>${s.alpa} hari</strong></div>
          </div>
        </div>
        <h3 style="font-size:0.88rem;font-weight:800;margin:0 0 0.45rem;">Riwayat Pengajuan Perizinan</h3>
        ${D.attendance.permissionRequests
          .map(
            (p) => `<div style="border:1px solid var(--border);border-radius:0.75rem;padding:0.55rem 0.7rem;margin-bottom:0.45rem;font-size:0.78rem;">
                      <div style="display:flex;justify-content:space-between;"><strong>${esc(p.type)} · ${esc(p.date)}</strong><span class="pill status-graded">${esc(p.status)}</span></div>
                      <div style="color:var(--text-muted);">${esc(p.reason)}</div>
                    </div>`
          )
          .join("")}
      </div>
    </div>

    <div class="card" style="margin-top:1rem;">
      <h3 class="card-title" style="margin-bottom:0.65rem;">Riwayat Kehadiran Harian</h3>
      <div class="table-wrap">
        <table class="data-table">
          <thead><tr><th>Tanggal</th><th>Status</th><th>Jam Masuk</th><th>Cakupan Mapel</th><th>Keterangan</th></tr></thead>
          <tbody>
            ${D.attendance.dailyLogs
              .map(
                (l) => `
              <tr>
                <td><strong>${esc(l.date)}</strong></td>
                <td><span class="pill ${l.status === "Hadir" ? "status-graded" : l.status === "Terlambat" ? "status-doing" : "status-submitted"}">${esc(l.status)}</span></td>
                <td>${esc(l.checkIn)}</td>
                <td>${esc(l.subject)}</td>
                <td>${esc(l.note)}</td>
              </tr>`
              )
              .join("")}
          </tbody>
        </table>
      </div>
    </div>
  `;
}

function openPermissionModal() {
  openModal(
    "Ajukan Izin / Koreksi Kehadiran",
    `
      <div class="field">
        <label>Jenis Pengajuan</label>
        <select id="perm-type" class="select">
          <option value="Izin">Izin Kegiatan / Keluarga</option>
          <option value="Sakit">Sakit (Lampirkan surat)</option>
          <option value="Koreksi Presensi">Koreksi Data Presensi (Salah catat)</option>
        </select>
      </div>
      <div class="field">
        <label>Tanggal</label>
        <input id="perm-date" class="input" type="date" value="2026-12-15" />
      </div>
      <div class="field">
        <label>Alasan / Keterangan</label>
        <textarea id="perm-reason" class="textarea" rows="3" placeholder="Tuliskan alasan izin atau detail koreksi untuk diperiksa Wali Kelas..."></textarea>
      </div>
      <div style="display:flex;justify-content:flex-end;gap:0.5rem;">
        <button class="btn" onclick="closeModal()">Batal</button>
        <button class="btn btn-primary" onclick="submitPermission()">Kirim ke Wali Kelas</button>
      </div>
    `
  );
}

function submitPermission() {
  const type = document.getElementById("perm-type").value;
  const date = document.getElementById("perm-date").value;
  const reason = document.getElementById("perm-reason").value.trim() || "Menunggu verifikasi wali kelas";
  D.attendance.permissionRequests.unshift({ id: "izin-" + Date.now(), type, date, reason, status: "Menunggu Persetujuan" });
  closeModal();
  showToast("Pengajuan berhasil dikirim ke Wali Kelas!", "📨");
  renderCurrentPage();
}

// ---------------- 11. Kesiswaan, Ekskul & Konseling BK ----------------

function renderKesiswaan() {
  const k = D.kesiswaan;
  return `
    <div class="card-header">
      <div>
        <h1 style="margin:0;font-size:1.35rem;font-weight:800;">🏅 Kesiswaan, Ekstrakurikuler & Bimbingan Konseling</h1>
        <p class="card-subtitle">Menutup celah modul STD & BK dari ekosistem SISTLABUM agar terintegrasi di Portal Siswa.</p>
      </div>
      <button class="btn btn-primary btn-sm" onclick="openCounselingModal()">💜 Ajukan Sesi Konseling BK</button>
    </div>

    <div class="grid grid-2" style="margin-bottom:1rem;">
      <div class="card">
        <div class="card-header">
          <h2 class="card-title">🏆 Poin Karakter & Prestasi</h2>
          <div style="display:flex;gap:0.4rem;">
            <span class="pill status-graded">+${k.achievementPoints} Prestasi</span>
            <span class="pill status-doing">-${k.violationPoints} Catatan Tatib</span>
          </div>
        </div>
        ${k.records
          .map(
            (r) => `
          <div style="display:flex;justify-content:space-between;align-items:center;border-bottom:1px solid #f1f5f9;padding:0.55rem 0;font-size:0.83rem;">
            <div><strong>${esc(r.title)}</strong><br/><span style="font-size:0.73rem;color:var(--text-muted);">${esc(r.kind)} · ${esc(r.date)}</span></div>
            <span class="pill ${r.points.startsWith("+") ? "status-graded" : "status-late"}">${esc(r.points)}</span>
          </div>`
          )
          .join("")}
      </div>

      <div class="card">
        <h2 class="card-title" style="margin-bottom:0.7rem;">⚽ Ekstrakurikuler Diikuti</h2>
        ${k.extracurriculars
          .map(
            (ex) => `
          <div style="border:1px solid var(--border);border-radius:0.85rem;padding:0.75rem;margin-bottom:0.6rem;">
            <div style="display:flex;justify-content:space-between;align-items:center;">
              <strong>${esc(ex.name)}</strong>
              <span class="pill status-graded">${esc(ex.predicate)}</span>
            </div>
            <div style="font-size:0.78rem;color:var(--text-muted);margin-top:0.2rem;">${esc(ex.schedule)} · Pembina: ${esc(ex.coach)}</div>
          </div>`
          )
          .join("")}

        <h2 class="card-title" style="margin:0.85rem 0 0.5rem;">💜 Bimbingan Konseling (Privat & Terenkripsi)</h2>
        ${k.counselingRequests
          .map(
            (c) => `
          <div style="background:#f5f3ff;border:1px solid #ddd6fe;border-radius:0.85rem;padding:0.75rem;font-size:0.82rem;">
            <div style="display:flex;justify-content:space-between;"><strong>${esc(c.topic)}</strong><span class="pill status-purple">${esc(c.status)}</span></div>
            <div style="color:var(--text-secondary);margin-top:0.2rem;">${esc(c.counselor)} · ${esc(c.date)}</div>
          </div>`
          )
          .join("")}
      </div>
    </div>
  `;
}

function openCounselingModal() {
  openModal(
    "Permintaan Konseling BK (Privat & Rahasia)",
    `
      <div class="banner banner-safe" style="margin-bottom:0.85rem;">
        <span>🔐</span>
        <span>Sesuai kebijakan keamanan data anak (Dokumen 09), isi catatan konseling dienkripsi dan hanya diakses oleh Guru BK berwenang.</span>
      </div>
      <div class="field">
        <label>Topik Konsultasi</label>
        <input id="bk-topic" class="input" placeholder="Misal: Kesulitan mengatur waktu belajar / konsultasi minat"/>
      </div>
      <div class="field">
        <label>Preferensi Jadwal</label>
        <input id="bk-time" class="input" value="Rabu · Jam Istirahat Kedua"/>
      </div>
      <div style="display:flex;justify-content:flex-end;gap:0.5rem;">
        <button class="btn" onclick="closeModal()">Batal</button>
        <button class="btn btn-primary" onclick="submitCounseling()">Kirim Permintaan Privat</button>
      </div>
    `
  );
}

function submitCounseling() {
  const topic = document.getElementById("bk-topic").value.trim();
  const date = document.getElementById("bk-time").value.trim();
  if (!topic) return showToast("Tuliskan topik konsultasi terlebih dahulu.", "⚠️");
  D.kesiswaan.counselingRequests.unshift({
    id: "bk-" + Date.now(),
    topic,
    counselor: "Ibu Nadia Kusuma, S.Psi.",
    date,
    status: "Diajukan (Privat)"
  });
  closeModal();
  showToast("Permintaan konseling BK terkirim secara privat.", "💜");
  renderCurrentPage();
}

// ---------------- 12. Perpustakaan Digital ----------------

function renderPerpustakaan() {
  const cats = ["Semua", "Pelajaran", "Sains", "Fiksi", "Teknologi", "Referensi"];
  const q = state.libraryQuery.toLowerCase();
  const books = D.library.books.filter(
    (b) =>
      (state.libraryCat === "Semua" || b.category === state.libraryCat) &&
      (!q || b.title.toLowerCase().includes(q) || b.author.toLowerCase().includes(q))
  );

  return `
    <div class="card-header">
      <div>
        <h1 style="margin:0;font-size:1.35rem;font-weight:800;">📖 Perpustakaan Digital SMP Lab</h1>
        <p class="card-subtitle">Terintegrasi dengan Modul Sarpras & Perpustakaan (Katalog, E-Book, Peminjaman & Keterlambatan).</p>
      </div>
    </div>

    <div class="card" style="margin-bottom:1rem;">
      <div style="display:flex;gap:0.75rem;flex-wrap:wrap;align-items:center;">
        <input class="input" style="max-width:340px;" placeholder="Cari judul buku atau nama penulis..." value="${esc(state.libraryQuery)}" oninput="state.libraryQuery=this.value;renderCurrentPage()"/>
        <div style="display:flex;gap:0.35rem;flex-wrap:wrap;">
          ${cats.map((c) => `<button class="tab-btn ${state.libraryCat === c ? "active" : ""}" onclick="state.libraryCat='${c}';renderCurrentPage()">${c}</button>`).join("")}
        </div>
      </div>
    </div>

    <div class="grid grid-dash">
      <div class="grid grid-2" style="align-content:start;">
        ${books
          .map(
            (b) => `
          <div class="card">
            <div style="display:flex;justify-content:space-between;gap:0.4rem;margin-bottom:0.35rem;">
              <span class="pill status-submitted">${esc(b.category)}</span>
              ${b.recommended ? `<span class="pill status-graded">⭐ Rekomendasi</span>` : ""}
            </div>
            <h3 style="margin:0 0 0.25rem;font-size:0.95rem;font-weight:800;">${esc(b.title)}</h3>
            <div style="font-size:0.78rem;color:var(--text-muted);margin-bottom:0.6rem;">Penulis: ${esc(b.author)} · ${esc(b.format)}</div>
            <div style="display:flex;gap:0.45rem;flex-wrap:wrap;">
              ${b.format.includes("E-Book") ? `<button class="btn btn-primary btn-sm" onclick="openEbookModal('${b.id}')">📘 Baca E-Book</button>` : ""}
              <button class="btn btn-sm" ${!b.available ? "disabled" : ""} onclick="showToast('Permintaan pinjam buku cetak dikirim ke pustakawan.', '📚')">
                ${b.available ? "Pinjam Buku" : "Sedang Dipinjam"}
              </button>
            </div>
          </div>`
          )
          .join("")}
      </div>

      <div class="card" style="align-content:start;">
        <h2 class="card-title" style="margin-bottom:0.7rem;">📋 Riwayat & Status Peminjaman</h2>
        ${D.library.loans
          .map(
            (ln) => `
          <div style="border:1px solid var(--border);border-radius:0.85rem;padding:0.75rem;margin-bottom:0.6rem;background:${ln.status.includes("Terlambat") ? "#fff1f2" : "#fff"};">
            <div style="display:flex;justify-content:space-between;align-items:center;gap:0.4rem;">
              <strong style="font-size:0.85rem;">${esc(ln.title)}</strong>
              <span class="pill ${ln.status.includes("Terlambat") ? "status-late" : "status-graded"}">${esc(ln.status)}</span>
            </div>
            <div style="font-size:0.75rem;color:var(--text-secondary);margin-top:0.25rem;">Pinjam: ${esc(ln.borrowDate)} · Batas Kembali: ${esc(ln.dueDate)}</div>
            <div style="font-size:0.74rem;color:${ln.status.includes("Terlambat") ? "#be123c" : "var(--text-muted)"};font-weight:700;margin-top:0.2rem;">${esc(ln.fineNote)}</div>
          </div>`
          )
          .join("")}
      </div>
    </div>
  `;
}

function openEbookModal(bookId) {
  const b = D.library.books.find((x) => x.id === bookId);
  if (!b) return;
  openModal(
    `Pembaca E-Book: ${b.title}`,
    `<p style="font-size:0.82rem;color:var(--text-muted);">Penulis: ${esc(b.author)}</p>
     <div style="background:#f8fafc;border:1px solid var(--border);border-radius:0.85rem;padding:1.2rem;line-height:1.7;font-size:0.88rem;">
       <strong>Bab 1 — Pendahuluan</strong><br/>
       Ini adalah pratinjau pembaca buku digital terintegrasi di Portal Siswa SMP Lab Malang. Siswa dapat membaca koleksi referensi belajar secara aman langsung dari browser atau HP.
     </div>
     <div style="text-align:right;margin-top:0.9rem;"><button class="btn btn-primary" onclick="closeModal()">Tutup E-Book</button></div>`
  );
}

// ---------------- 13. Dokumen Saya & Status Administrasi ----------------

function renderDokumen() {
  return `
    <div class="card-header">
      <div>
        <h1 style="margin:0;font-size:1.35rem;font-weight:800;">🗂️ Dokumen Saya & Status Administrasi</h1>
        <p class="card-subtitle">Akses dokumen akademik terotorisasi dengan pembatasan ketat dokumen sensitif keluarga/keuangan.</p>
      </div>
    </div>

    <div class="grid grid-2" style="margin-bottom:1rem;">
      ${D.documents
        .map(
          (doc) => `
        <div class="card" style="display:flex;justify-content:space-between;align-items:center;gap:0.8rem;opacity:${doc.restricted ? 0.78 : 1};">
          <div>
            <span class="pill ${doc.restricted ? "status-late" : "status-graded"}">${esc(doc.type)}</span>
            <h3 style="margin:0.35rem 0 0.2rem;font-size:0.95rem;font-weight:800;">${esc(doc.name)}</h3>
            <div style="font-size:0.76rem;color:var(--text-muted);">${esc(doc.issued)} · Status: <strong>${esc(doc.status)}</strong></div>
          </div>
          ${
            doc.restricted
              ? `<button class="btn btn-sm" disabled>🔒 Terbatas</button>`
              : `<button class="btn btn-primary btn-sm" onclick="openDocPreview('${doc.id}')">Lihat / Unduh</button>`
          }
        </div>`
        )
        .join("")}
    </div>

    <div class="card">
      <h2 class="card-title" style="margin-bottom:0.5rem;">🧾 Status Administrasi / Keuangan (SISTLABUM)</h2>
      <div class="banner banner-info">
        <span>ℹ️</span>
        <span>${esc(D.kesiswaan.billingNote)}</span>
      </div>
    </div>
  `;
}

function openDocPreview(docId) {
  const doc = D.documents.find((d) => d.id === docId);
  if (!doc) return;
  if (docId === "doc-1") {
    openModal(
      "Kartu Pelajar Digital — SMP Lab Malang",
      `
        <div style="background:linear-gradient(135deg,#0284c7,#4f46e5);color:#fff;border-radius:1.1rem;padding:1.25rem;display:flex;justify-content:space-between;align-items:center;gap:1rem;flex-wrap:wrap;">
          <div>
            <div style="font-size:0.72rem;opacity:0.85;font-weight:700;">SMP LABORATORIUM UM (MALANG)</div>
            <div style="font-size:1.2rem;font-weight:800;margin:0.25rem 0;">${esc(D.student.name)}</div>
            <div style="font-size:0.8rem;">NIS: ${esc(D.student.nis)} · NISN: ${esc(D.student.nisn)}</div>
            <div style="font-size:0.8rem;">Kelas: ${esc(D.student.className)} · TA ${esc(D.student.academicYear)}</div>
          </div>
          <div style="background:#fff;color:#0f172a;padding:0.6rem;border-radius:0.7rem;text-align:center;font-size:0.68rem;font-weight:800;">
            [ QR VERIFIKASI ]<br/>SL-262708014
          </div>
        </div>
        <div style="text-align:right;margin-top:0.9rem;">
          <button class="btn btn-primary" onclick="showToast('Kartu Pelajar disimpan ke perangkat','⬇️');closeModal()">⬇️ Unduh Kartu</button>
        </div>
      `
    );
    return;
  }
  openModal(
    doc.name,
    `<p style="font-size:0.85rem;color:var(--text-secondary);">Dokumen <strong>${esc(doc.name)}</strong> (${esc(doc.issued)}) siap diunduh dengan tanda tangan QR verifikasi sekolah.</p>
     <div style="text-align:right;"><button class="btn btn-primary" onclick="showToast('Mengunduh ${esc(doc.name)}','⬇️');closeModal()">⬇️ Unduh PDF</button></div>`
  );
}

// ---------------- 14. Gamifikasi Positif, Planner & Catatan Belajar ----------------

function renderPlannerCatatan() {
  const nq = state.noteQuery.toLowerCase();
  const filteredNotes = D.notes.filter(
    (n) => !nq || n.title.toLowerCase().includes(nq) || n.content.toLowerCase().includes(nq) || n.subject.toLowerCase().includes(nq)
  );

  return `
    <div class="card-header">
      <div>
        <h1 style="margin:0;font-size:1.35rem;font-weight:800;">🎯 Gamifikasi Positif, Learning Planner & Catatan Belajar</h1>
        <p class="card-subtitle">Fitur tambahan LMS (Bab 14) tanpa leaderboard publik yang mempermalukan siswa.</p>
      </div>
    </div>

    <div class="tabs">
      <button class="tab-btn ${state.plannerTab === "gamifikasi" ? "active" : ""}" onclick="state.plannerTab='gamifikasi';renderCurrentPage()">🏅 Badge & Target Mingguan</button>
      <button class="tab-btn ${state.plannerTab === "planner" ? "active" : ""}" onclick="state.plannerTab='planner';renderCurrentPage()">🗓️ Personal Learning Planner</button>
      <button class="tab-btn ${state.plannerTab === "catatan" ? "active" : ""}" onclick="state.plannerTab='catatan';renderCurrentPage()">📒 Catatan Belajar</button>
    </div>

    ${
      state.plannerTab === "gamifikasi"
        ? `
        <div class="grid grid-dash">
          <div class="card">
            <h2 class="card-title" style="margin-bottom:0.75rem;">🏅 Koleksi Badge Pencapaian Pribadi</h2>
            <div class="grid grid-2">
              ${D.gamification.badges
                .map(
                  (b) => `
                <div style="border:1px solid var(--border);border-radius:0.9rem;padding:0.85rem;opacity:${b.unlocked ? 1 : 0.55};background:${b.unlocked ? "#fffbeb" : "#f8fafc"};">
                  <div style="font-size:1.6rem;">${b.icon}</div>
                  <div style="font-weight:800;font-size:0.9rem;margin-top:0.25rem;">${esc(b.name)}</div>
                  <div style="font-size:0.76rem;color:var(--text-secondary);">${esc(b.desc)}</div>
                </div>`
                )
                .join("")}
            </div>
          </div>
          <div class="card">
            <h2 class="card-title" style="margin-bottom:0.7rem;">🔥 Target Belajar Mingguan (${D.student.activityPoints} Poin)</h2>
            ${D.gamification.weeklyTargets
              .map(
                (t) => `
              <div style="margin-bottom:0.8rem;">
                <div style="display:flex;justify-content:space-between;font-size:0.8rem;font-weight:700;margin-bottom:0.25rem;">
                  <span>${esc(t.label)}</span><span>${t.current}/${t.target}</span>
                </div>
                <div class="progress-track light"><div class="progress-fill mint" style="width:${Math.round((t.current / t.target) * 100)}%"></div></div>
              </div>`
              )
              .join("")}
            <div class="banner banner-safe"><span>💚</span><span>Poin dan badge bersifat personal untuk memotivasi dirimu sendiri tanpa ranking publik antarsiswa.</span></div>
          </div>
        </div>`
        : state.plannerTab === "planner"
        ? `
        <div class="card">
          <div class="card-header">
            <h2 class="card-title">🗓️ Daftar Target Belajar Pribadi</h2>
            <div style="display:flex;gap:0.45rem;">
              <input id="new-plan-txt" class="input" style="max-width:260px;" placeholder="Tambah target belajar baru..."/>
              <button class="btn btn-primary btn-sm" onclick="addPlannerItem()">+ Tambah</button>
            </div>
          </div>
          ${D.plannerItems
            .map(
              (p) => `
            <label style="display:flex;align-items:center;justify-content:space-between;gap:0.75rem;padding:0.75rem;border:1px solid var(--border);border-radius:0.85rem;margin-bottom:0.5rem;cursor:pointer;background:${p.done ? "#f8fafc" : "#fff"};">
              <span style="display:flex;align-items:center;gap:0.65rem;">
                <input type="checkbox" ${p.done ? "checked" : ""} onchange="togglePlannerItem('${p.id}')"/>
                <span style="text-decoration:${p.done ? "line-through" : "none"};font-weight:700;font-size:0.86rem;">${esc(p.text)}</span>
              </span>
              <span class="pill status-submitted">${esc(p.subject)} · ${esc(p.due)}</span>
            </label>`
            )
            .join("")}
        </div>`
        : `
        <div class="card">
          <div class="card-header">
            <input class="input" style="max-width:320px;" placeholder="Cari catatan berdasarkan mapel atau kata kunci..." value="${esc(state.noteQuery)}" oninput="state.noteQuery=this.value;renderCurrentPage()"/>
            <button class="btn btn-primary btn-sm" onclick="openAddNoteModal()">+ Tulis Catatan Baru</button>
          </div>
          <div class="grid grid-3">
            ${filteredNotes
              .map(
                (n) => `
              <div style="border:1px solid var(--border);border-radius:0.9rem;padding:0.9rem;background:#fffbeb;">
                <span class="pill status-doing">${esc(n.subject)} · ${esc(n.chapter)}</span>
                <h3 style="margin:0.4rem 0 0.3rem;font-size:0.95rem;font-weight:800;">${esc(n.title)}</h3>
                <p style="font-size:0.8rem;color:var(--text-secondary);line-height:1.5;margin:0 0 0.5rem;">${esc(n.content)}</p>
                <div style="font-size:0.72rem;color:var(--text-muted);">Diperbarui: ${esc(n.updatedAt)}</div>
              </div>`
              )
              .join("")}
          </div>
        </div>`
    }
  `;
}

function togglePlannerItem(id) {
  const item = D.plannerItems.find((p) => p.id === id);
  if (item) item.done = !item.done;
  renderCurrentPage();
}

function addPlannerItem() {
  const val = document.getElementById("new-plan-txt")?.value.trim();
  if (!val) return;
  D.plannerItems.unshift({ id: "pl-" + Date.now(), text: val, subject: "Target Pribadi", due: "Minggu ini", done: false });
  showToast("Target belajar ditambahkan!", "🎯");
  renderCurrentPage();
}

function openAddNoteModal() {
  openModal(
    "Tambah Catatan Belajar",
    `
      <div class="field"><label>Mata Pelajaran</label><select id="note-subj" class="select">${D.subjects.map((s) => `<option value="${esc(s.name)}">${esc(s.name)}</option>`).join("")}</select></div>
      <div class="field"><label>Bab / Topik</label><input id="note-chap" class="input" value="Bab 2 – Aljabar"/></div>
      <div class="field"><label>Judul Catatan</label><input id="note-title" class="input" placeholder="Ringkasan materi..."/></div>
      <div class="field"><label>Isi Rangkuman</label><textarea id="note-body" class="textarea" rows="4"></textarea></div>
      <div style="text-align:right;"><button class="btn btn-primary" onclick="saveNewNote()">Simpan Catatan</button></div>
    `
  );
}

function saveNewNote() {
  const subject = document.getElementById("note-subj").value;
  const chapter = document.getElementById("note-chap").value;
  const title = document.getElementById("note-title").value.trim();
  const content = document.getElementById("note-body").value.trim();
  if (!title || !content) return showToast("Lengkapi judul dan isi catatan.", "⚠️");
  D.notes.unshift({ id: "nt-" + Date.now(), subject, chapter, title, content, updatedAt: "Baru saja" });
  closeModal();
  showToast("Catatan belajar tersimpan!", "📒");
  renderCurrentPage();
}

// ---------------- 15. Kelas Virtual (Tautan & Rekaman) ----------------

function renderKelasVirtual() {
  return `
    <div class="card-header">
      <div>
        <h1 style="margin:0;font-size:1.35rem;font-weight:800;">🎥 Kelas Virtual</h1>
        <p class="card-subtitle">Tautan pertemuan daring (Google Meet/Zoom eksternal sesuai batasan v1 SISTLABUM) & rekaman pembelajaran.</p>
      </div>
    </div>
    <div class="grid grid-2">
      ${D.virtualClasses
        .map(
          (vc) => `
        <div class="card">
          <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:0.4rem;">
            <span class="pill status-submitted">${esc(vc.subject)}</span>
            <span class="pill ${vc.meetingUrl ? "status-graded" : "status-todo"}">${esc(vc.status)}</span>
          </div>
          <h3 style="margin:0 0 0.25rem;font-size:1rem;font-weight:800;">${esc(vc.topic)}</h3>
          <div style="font-size:0.8rem;color:var(--text-secondary);margin-bottom:0.75rem;">
            ${esc(vc.teacher)} · ${esc(vc.schedule)}
          </div>
          <div style="display:flex;gap:0.5rem;flex-wrap:wrap;">
            ${vc.meetingUrl ? `<button class="btn btn-primary btn-sm" onclick="showToast('Membuka tautan pertemuan eksternal dengan aman...','🎥')">🎥 Gabung Pertemuan</button>` : ""}
            ${vc.recordingAvailable ? `<button class="btn btn-primary btn-sm" onclick="showToast('Memutar rekaman kelas...','▶️')">▶️ Putar Rekaman</button>` : ""}
            <button class="btn btn-sm" onclick="showToast('Mengunduh ${esc(vc.materialName)}','📄')">📄 Materi Pertemuan</button>
          </div>
        </div>`
        )
        .join("")}
    </div>
  `;
}

// ---------------- 16. Profil & Pengaturan Akun Siswa (Sesuai Referensi UI + Tanpa 2FA per AGENTS.md §6.11) ----------------

function studentUniformSvg() {
  return `
    <svg viewBox="0 0 120 148" width="100%" height="100%" role="img" aria-label="Ilustrasi Foto Siswa SMP">
      <defs>
        <linearGradient id="shirtGrad" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#ffffff"/>
          <stop offset="100%" stop-color="#e2e8f0"/>
        </linearGradient>
      </defs>
      <!-- Bahu & Seragam Putih SMP -->
      <path d="M16 148 C18 112 36 102 60 102 C84 102 102 112 104 148 Z" fill="url(#shirtGrad)"/>
      <!-- Kerah & Dasi Biru SMP -->
      <polygon points="48,102 60,118 72,102" fill="#e2e8f0"/>
      <polygon points="56,112 64,112 67,148 53,148" fill="#1e3a8a"/>
      <polygon points="55,107 65,107 63,115 57,115" fill="#172554"/>
      <!-- Saku & Badge OSIS SMP -->
      <rect x="74" y="122" width="16" height="18" rx="3" fill="#f1f5f9" stroke="#cbd5e1" stroke-width="1"/>
      <circle cx="82" cy="130" r="4" fill="#1d4ed8"/>
      <!-- Leher & Kepala -->
      <rect x="51" y="84" width="18" height="22" rx="8" fill="#f1c29b"/>
      <ellipse cx="60" cy="60" rx="25" ry="29" fill="#f5cba7"/>
      <!-- Telinga -->
      <ellipse cx="35" cy="62" rx="4" ry="7" fill="#eab38f"/>
      <ellipse cx="85" cy="62" rx="4" ry="7" fill="#eab38f"/>
      <!-- Rambut Rapih Pelajar -->
      <path d="M33 56 C32 30 48 22 62 23 C77 24 88 33 87 56 C83 42 74 37 60 38 C46 39 38 44 33 56 Z" fill="#1e293b"/>
      <!-- Alis, Mata & Senyum -->
      <path d="M44 53 Q49 50 54 53" stroke="#1e293b" stroke-width="2" fill="none" stroke-linecap="round"/>
      <path d="M66 53 Q71 50 76 53" stroke="#1e293b" stroke-width="2" fill="none" stroke-linecap="round"/>
      <circle cx="49" cy="59" r="2.6" fill="#0f172a"/>
      <circle cx="71" cy="59" r="2.6" fill="#0f172a"/>
      <path d="M53 73 Q60 79 67 73" stroke="#9a5b46" stroke-width="2.2" fill="none" stroke-linecap="round"/>
    </svg>`;
}

function schoolBuildingSilhouetteSvg() {
  return `
    <svg class="profile-school-silhouette" viewBox="0 0 360 140" fill="none" aria-hidden="true">
      <rect x="60" y="55" width="240" height="85" fill="#ffffff"/>
      <polygon points="48,55 180,14 312,55" fill="#ffffff"/>
      <rect x="155" y="72" width="50" height="68" fill="#bfdbfe"/>
      <rect x="85" y="72" width="22" height="22" rx="2" fill="#bfdbfe"/>
      <rect x="118" y="72" width="22" height="22" rx="2" fill="#bfdbfe"/>
      <rect x="220" y="72" width="22" height="22" rx="2" fill="#bfdbfe"/>
      <rect x="253" y="72" width="22" height="22" rx="2" fill="#bfdbfe"/>
      <rect x="85" y="104" width="22" height="22" rx="2" fill="#bfdbfe"/>
      <rect x="118" y="104" width="22" height="22" rx="2" fill="#bfdbfe"/>
      <rect x="220" y="104" width="22" height="22" rx="2" fill="#bfdbfe"/>
      <rect x="253" y="104" width="22" height="22" rx="2" fill="#bfdbfe"/>
    </svg>`;
}

function renderProfil() {
  const s = D.student;
  const achCount = D.kesiswaan.records.filter((r) => r.kind === "Prestasi").length;
  const tabs = [
    { id: "pribadi", icon: "👤", label: "Data Pribadi" },
    { id: "akademik", icon: "🎓", label: "Data Akademik" },
    { id: "ortu", icon: "👥", label: "Orang Tua / Wali" },
    { id: "prestasi", icon: "🏆", label: "Riwayat & Prestasi" },
    { id: "akun", icon: "⚙️", label: "Pengaturan Akun" }
  ];

  let tabContent = "";
  if (state.profileTab === "pribadi") {
    tabContent = `
      <div class="grid grid-2" style="margin-bottom:1rem;">
        <div class="card">
          <div class="card-header">
            <h3 class="card-title"><span style="color:#2563eb;">👤</span> Informasi Pribadi</h3>
          </div>
          <div class="profile-kv-list">
            <div class="profile-kv-row"><span class="profile-kv-label">Nama Lengkap</span><span>:</span><span class="profile-kv-val">${esc(s.name)}</span></div>
            <div class="profile-kv-row"><span class="profile-kv-label">NIS</span><span>:</span><span class="profile-kv-val">${esc(s.nis)}</span></div>
            <div class="profile-kv-row"><span class="profile-kv-label">NISN</span><span>:</span><span class="profile-kv-val">${esc(s.nisn)}</span></div>
            <div class="profile-kv-row"><span class="profile-kv-label">Tempat, Tanggal Lahir</span><span>:</span><span class="profile-kv-val">${esc(s.birthPlaceDate)}</span></div>
            <div class="profile-kv-row"><span class="profile-kv-label">Jenis Kelamin</span><span>:</span><span class="profile-kv-val">${esc(s.gender)}</span></div>
            <div class="profile-kv-row"><span class="profile-kv-label">Agama</span><span>:</span><span class="profile-kv-val">${esc(s.religion)}</span></div>
            <div class="profile-kv-row"><span class="profile-kv-label">Alamat</span><span>:</span><span class="profile-kv-val">${esc(s.address)}</span></div>
            <div class="profile-kv-row"><span class="profile-kv-label">No. HP</span><span>:</span><span class="profile-kv-val">${esc(s.phone)}</span></div>
            <div class="profile-kv-row"><span class="profile-kv-label">Email</span><span>:</span><span class="profile-kv-val">${esc(s.email)}</span></div>
          </div>
        </div>

        <div class="card" style="display:flex;flex-direction:column;justify-content:space-between;gap:0.9rem;">
          <div>
            <div class="card-header">
              <h3 class="card-title"><span style="color:#2563eb;">🎓</span> Informasi Akademik</h3>
            </div>
            <div class="profile-kv-list">
              <div class="profile-kv-row"><span class="profile-kv-label">Kelas & Jenjang</span><span>:</span><span class="profile-kv-val">${esc(s.className)} · ${esc(s.gradeLevel)}</span></div>
              <div class="profile-kv-row"><span class="profile-kv-label">Tahun Masuk</span><span>:</span><span class="profile-kv-val">${esc(s.entryYear)}</span></div>
              <div class="profile-kv-row"><span class="profile-kv-label">Status Siswa</span><span>:</span><span class="profile-kv-val" style="color:#15803d;">${esc(s.status)}</span></div>
              <div class="profile-kv-row"><span class="profile-kv-label">Wali Kelas</span><span>:</span><span class="profile-kv-val">${esc(s.homeroomTeacher)}</span></div>
            </div>
          </div>
          <div class="banner banner-info">
            <span>ℹ️</span>
            <span>Anda adalah siswa aktif di <strong>SMP Lab Malang</strong> untuk tahun ajaran <strong>${esc(s.academicYear)}</strong>.</span>
          </div>
        </div>
      </div>

      <div class="grid grid-2" style="margin-bottom:1rem;">
        <div class="card">
          <div class="card-header">
            <h3 class="card-title"><span style="color:#2563eb;">👥</span> Data Orang Tua / Wali</h3>
          </div>
          <div class="profile-kv-list">
            <div class="profile-kv-row"><span class="profile-kv-label">Ayah</span><span>:</span><span class="profile-kv-val">${esc(s.fatherName)}</span></div>
            <div class="profile-kv-row"><span class="profile-kv-label">Ibu</span><span>:</span><span class="profile-kv-val">${esc(s.motherName)}</span></div>
            <div class="profile-kv-row"><span class="profile-kv-label">No. HP Orang Tua</span><span>:</span><span class="profile-kv-val">${esc(s.guardianPhone)}</span></div>
            <div class="profile-kv-row"><span class="profile-kv-label">Alamat Orang Tua</span><span>:</span><span class="profile-kv-val">${esc(s.guardianAddress)}</span></div>
          </div>
        </div>

        <div class="card">
          <div class="card-header">
            <h3 class="card-title"><span style="color:#2563eb;">📊</span> Statistik Akademik</h3>
          </div>
          <div class="profile-stat-boxes">
            <div class="profile-stat-box blue" onclick="navigate('nilai')" style="cursor:pointer;">
              <div class="profile-stat-icon">📘</div>
              <div class="profile-stat-num">${D.grades.overallAvg.toFixed(2)}</div>
              <div class="profile-stat-cap">Rata-rata Nilai</div>
            </div>
            <div class="profile-stat-box green" onclick="navigate('kehadiran')" style="cursor:pointer;">
              <div class="profile-stat-icon">✓</div>
              <div class="profile-stat-num">${D.attendance.summary.persentase}%</div>
              <div class="profile-stat-cap">Kehadiran</div>
            </div>
            <div class="profile-stat-box amber" onclick="navigate('kesiswaan')" style="cursor:pointer;">
              <div class="profile-stat-icon">🏆</div>
              <div class="profile-stat-num">${achCount}</div>
              <div class="profile-stat-cap">Prestasi</div>
            </div>
          </div>
        </div>
      </div>

      <div class="card">
        <div class="card-header">
          <h3 class="card-title"><span style="color:#2563eb;">📄</span> Dokumen & Berkas</h3>
        </div>
        <div class="profile-docs-grid">
          <div class="profile-doc-tile">
            <span class="profile-doc-badge pdf">PDF</span>
            <div style="font-size:0.82rem;font-weight:700;">Kartu Pelajar</div>
            <button class="btn btn-sm" style="width:100%;" onclick="openDocPreview('doc-1')">Unduh</button>
          </div>
          <div class="profile-doc-tile">
            <span class="profile-doc-badge pdf">PDF</span>
            <div style="font-size:0.82rem;font-weight:700;">Kartu Keluarga</div>
            <button class="btn btn-sm" style="width:100%;" onclick="showToast('Kartu Keluarga bersifat sensitif & dibatasi (akses penuh di Portal Orang Tua).', '🔒')">Terbatas 🔒</button>
          </div>
          <div class="profile-doc-tile">
            <span class="profile-doc-badge pdf">PDF</span>
            <div style="font-size:0.82rem;font-weight:700;">Surat Keterangan</div>
            <button class="btn btn-sm" style="width:100%;" onclick="openDocPreview('doc-5')">Unduh</button>
          </div>
          <div class="profile-doc-tile">
            <span class="profile-doc-badge doc">DOC</span>
            <div style="font-size:0.82rem;font-weight:700;">Raport Terakhir</div>
            <button class="btn btn-sm" style="width:100%;" onclick="openDocPreview('doc-4')">Unduh</button>
          </div>
          <button class="profile-all-docs-btn" onclick="navigate('dokumen')">
            <span>📁</span><span>Lihat Semua Dokumen ›</span>
          </button>
        </div>
      </div>`;
  } else if (state.profileTab === "akademik") {
    const prog = D.programs[state.program];
    tabContent = `
      <div class="grid grid-2">
        <div class="card">
          <h3 class="card-title" style="margin-bottom:0.8rem;">🎓 Detail Akademik & Penempatan Kelas</h3>
          <div class="profile-kv-list">
            <div class="profile-kv-row"><span class="profile-kv-label">Tahun Ajaran Aktif</span><span>:</span><span class="profile-kv-val">${esc(s.academicYear)} (${esc(s.semester)})</span></div>
            <div class="profile-kv-row"><span class="profile-kv-label">Rombongan Belajar</span><span>:</span><span class="profile-kv-val">${esc(s.className)} · ${esc(s.gradeLevel)}</span></div>
            <div class="profile-kv-row"><span class="profile-kv-label">Program Belajar</span><span>:</span><span class="profile-kv-val">${esc(prog.label)}</span></div>
            <div class="profile-kv-row"><span class="profile-kv-label">Wali Kelas</span><span>:</span><span class="profile-kv-val">${esc(s.homeroomTeacher)}</span></div>
            <div class="profile-kv-row"><span class="profile-kv-label">Jumlah Mapel Aktif</span><span>:</span><span class="profile-kv-val">${D.subjects.length} Mata Pelajaran</span></div>
          </div>
          <div style="margin-top:0.9rem;display:flex;gap:0.5rem;flex-wrap:wrap;">
            <button class="btn btn-primary btn-sm" onclick="navigate('nilai')">Lihat Nilai & Progres →</button>
            <button class="btn btn-sm" onclick="navigate('jadwal')">Lihat Jadwal Kelas →</button>
          </div>
        </div>
        <div class="card">
          <h3 class="card-title" style="margin-bottom:0.75rem;">📚 Daftar Mata Pelajaran Diikuti</h3>
          ${D.subjects
            .map(
              (sub) => `<div style="display:flex;justify-content:space-between;align-items:center;padding:0.5rem 0;border-bottom:1px solid #f1f5f9;font-size:0.83rem;">
                          <span><strong>${esc(sub.name)}</strong> · ${esc(sub.teacher)}</span>
                          <span class="pill status-submitted">${esc(sub.jp)}</span>
                        </div>`
            )
            .join("")}
        </div>
      </div>`;
  } else if (state.profileTab === "ortu") {
    tabContent = `
      <div class="card">
        <div class="card-header">
          <h3 class="card-title">👥 Data Orang Tua / Wali Terhubung</h3>
          <span class="pill status-graded">Tersinkron dengan Portal Orang Tua</span>
        </div>
        <div class="grid grid-2">
          <div class="profile-kv-list">
            <div class="profile-kv-row"><span class="profile-kv-label">Nama Ayah</span><span>:</span><span class="profile-kv-val">${esc(s.fatherName)}</span></div>
            <div class="profile-kv-row"><span class="profile-kv-label">Nama Ibu</span><span>:</span><span class="profile-kv-val">${esc(s.motherName)}</span></div>
            <div class="profile-kv-row"><span class="profile-kv-label">Wali Utama Akun</span><span>:</span><span class="profile-kv-val">${esc(s.guardianName)}</span></div>
            <div class="profile-kv-row"><span class="profile-kv-label">No. HP Orang Tua</span><span>:</span><span class="profile-kv-val">${esc(s.guardianPhone)}</span></div>
            <div class="profile-kv-row"><span class="profile-kv-label">Alamat Orang Tua</span><span>:</span><span class="profile-kv-val">${esc(s.guardianAddress)}</span></div>
          </div>
          <div class="banner banner-info" style="align-self:start;">
            <span>🔒</span>
            <span>Orang tua memantau kehadiran, nilai terpublikasi, poin karakter, dan pengumuman resmi melalui <strong>Portal Orang Tua SISTLABUM</strong>. Perubahan kontak wali diverifikasi oleh Tata Usaha.</span>
          </div>
        </div>
      </div>`;
  } else if (state.profileTab === "prestasi") {
    tabContent = `
      <div class="grid grid-2">
        <div class="card">
          <div class="card-header">
            <h3 class="card-title">🏆 Riwayat Prestasi & Poin Karakter</h3>
            <button class="btn btn-sm" onclick="navigate('kesiswaan')">Buka Menu Kesiswaan →</button>
          </div>
          ${D.kesiswaan.records
            .map(
              (r) => `<div style="display:flex;justify-content:space-between;align-items:center;padding:0.6rem 0;border-bottom:1px solid #f1f5f9;font-size:0.84rem;">
                        <div><strong>${esc(r.title)}</strong><br/><span style="font-size:0.74rem;color:var(--text-muted);">${esc(r.kind)} · ${esc(r.date)}</span></div>
                        <span class="pill ${r.points.startsWith("+") ? "status-graded" : "status-late"}">${esc(r.points)}</span>
                      </div>`
            )
            .join("")}
        </div>
        <div class="card">
          <h3 class="card-title" style="margin-bottom:0.75rem;">⚽ Ekstrakurikuler & Lencana LMS</h3>
          ${D.kesiswaan.extracurriculars
            .map(
              (ex) => `<div style="border:1px solid var(--border);border-radius:0.8rem;padding:0.7rem;margin-bottom:0.55rem;font-size:0.83rem;">
                        <div style="display:flex;justify-content:space-between;"><strong>${esc(ex.name)}</strong><span class="pill status-graded">${esc(ex.predicate)}</span></div>
                        <div style="font-size:0.75rem;color:var(--text-muted);">${esc(ex.schedule)} · ${esc(ex.coach)}</div>
                      </div>`
            )
            .join("")}
        </div>
      </div>`;
  } else {
    tabContent = `
      <div class="grid grid-2">
        <div class="card">
          <h3 class="card-title" style="margin-bottom:0.75rem;">⚙️ Preferensi Akun & Keamanan</h3>
          <div class="banner banner-info" style="margin-bottom:0.85rem;">
            <span>ℹ️</span>
            <span>Login menggunakan kredensial akun (NIS/email & kata sandi) tanpa tantangan 2FA/TOTP sesuai aturan sistem SISTLABUM.</span>
          </div>
          <div class="field">
            <label>Preferensi Notifikasi Portal & Pengingat Tugas</label>
            <label style="display:flex;align-items:center;gap:0.5rem;font-weight:600;margin-bottom:0.35rem;"><input type="checkbox" checked/> Pengingat deadline tugas 24 jam sebelumnya</label>
            <label style="display:flex;align-items:center;gap:0.5rem;font-weight:600;margin-bottom:0.35rem;"><input type="checkbox" checked/> Pemberitahuan nilai & pembahasan baru</label>
            <label style="display:flex;align-items:center;gap:0.5rem;font-weight:600;"><input type="checkbox" checked/> Notifikasi balasan forum & pesan guru</label>
          </div>
          <div style="display:flex;gap:0.5rem;flex-wrap:wrap;">
            <button class="btn btn-primary btn-sm" onclick="showToast('Simulasi: dialog ubah kata sandi dibuka.', '🔑')">🔑 Ganti Kata Sandi</button>
            <button class="btn btn-sm" onclick="openCorrectionModal()">📝 Ajukan Koreksi Data ke TU</button>
          </div>
        </div>
        <div class="card">
          <h3 class="card-title" style="margin-bottom:0.75rem;">📱 Riwayat Login & Sesi Aktif</h3>
          ${s.sessions
            .map(
              (ses) => `
            <div style="border:1px solid var(--border);border-radius:0.8rem;padding:0.65rem 0.8rem;margin-bottom:0.5rem;display:flex;justify-content:space-between;align-items:center;gap:0.5rem;">
              <div style="font-size:0.8rem;">
                <strong>${esc(ses.device)}</strong><br/>
                <span style="color:var(--text-muted);">${esc(ses.location)} · ${esc(ses.time)}</span>
              </div>
              ${ses.current ? `<span class="pill status-graded">Sesi Ini</span>` : `<button class="btn btn-sm" onclick="revokeSession('${ses.id}')">Keluarkan</button>`}
            </div>`
            )
            .join("")}
        </div>
      </div>`;
  }

  return `
    <div class="card-header" style="margin-bottom:1rem;">
      <div style="display:flex;align-items:center;gap:0.75rem;">
        <div style="width:42px;height:42px;border-radius:999px;background:#2563eb;color:#fff;display:grid;place-items:center;font-size:1.15rem;flex-shrink:0;">👤</div>
        <div>
          <h1 style="margin:0;font-size:1.35rem;font-weight:800;">Profil & Pengaturan Akun Siswa</h1>
          <p class="card-subtitle">Data resmi bersumber dari Modul Kesiswaan (perubahan data resmi memerlukan persetujuan sekolah).</p>
        </div>
      </div>
      <div class="profile-breadcrumb">
        <button onclick="navigate('dashboard')">🏠 Beranda</button>
        <span>›</span>
        <span>Profil Siswa</span>
      </div>
    </div>

    <!-- Hero Card Profil Siswa -->
    <section class="profile-hero-card">
      <div class="profile-hero-top">
        ${schoolBuildingSilhouetteSvg()}
        <div class="profile-photo-frame">
          <div class="profile-photo-inner">
            ${studentUniformSvg()}
          </div>
        </div>
        <div class="profile-hero-identity">
          <div class="profile-name-row">
            <h2>${esc(s.name)}</h2>
            <span class="profile-active-badge"><span class="profile-active-dot"></span>${esc(s.status)}</span>
          </div>
          <div class="profile-nis-line">NIS: ${esc(s.nis)} &nbsp;|&nbsp; NISN: ${esc(s.nisn)}</div>
        </div>
      </div>

      <div class="profile-hero-body">
        <div class="profile-meta-grid">
          <div class="profile-meta-item">
            <div class="profile-meta-icon">📅</div>
            <div>
              <div class="profile-meta-label">Tempat, Tanggal Lahir</div>
              <div class="profile-meta-value">${esc(s.birthPlaceDate)}</div>
            </div>
          </div>
          <div class="profile-meta-item">
            <div class="profile-meta-icon">📅</div>
            <div>
              <div class="profile-meta-label">Tahun Masuk</div>
              <div class="profile-meta-value">${esc(s.entryYear)}</div>
            </div>
          </div>
          <div class="profile-meta-item">
            <div class="profile-meta-icon">👥</div>
            <div>
              <div class="profile-meta-label">Kelas & Jenjang</div>
              <div class="profile-meta-value">${esc(s.className)} · ${esc(s.gradeLevel)}</div>
            </div>
          </div>
          <div class="profile-meta-item">
            <div class="profile-meta-icon">🏠</div>
            <div>
              <div class="profile-meta-label">Wali Kelas</div>
              <div class="profile-meta-value">${esc(s.homeroomTeacher)}</div>
            </div>
          </div>
        </div>
      </div>
    </section>

    <!-- 5 Pill Tabs Profil -->
    <div class="profile-tabs-bar" role="tablist" aria-label="Bagian profil siswa">
      ${tabs
        .map(
          (t) => `<button class="profile-tab-pill ${state.profileTab === t.id ? "active" : ""}" role="tab" aria-selected="${state.profileTab === t.id}" onclick="state.profileTab='${t.id}';renderCurrentPage()">
                    <span>${t.icon}</span><span>${t.label}</span>
                  </button>`
        )
        .join("")}
    </div>

    ${tabContent}

    <div class="profile-footer-bar">
      <div style="display:flex;align-items:center;gap:0.5rem;">
        <span style="color:#2563eb;">🛡️</span>
        <span>Jika terdapat data yang tidak sesuai, segera hubungi bagian Tata Usaha sekolah.</span>
        <button class="btn btn-sm" onclick="openCorrectionModal()">Ajukan Koreksi</button>
      </div>
      <div>Terakhir diperbarui: <strong>${esc(s.lastUpdated)}</strong> 🔄</div>
    </div>
  `;
}

function openCorrectionModal() {
  openModal(
    "📝 Ajukan Koreksi Data Resmi ke Tata Usaha",
    `
      <p style="font-size:0.84rem;color:var(--text-secondary);margin-top:0;">Perubahan data identitas resmi (Nama, NISN, TTL, Data Orang Tua) diverifikasi terlebih dahulu oleh staf TU.</p>
      <div class="field"><label>Bagian yang Perlu Dikoreksi</label><select class="select"><option>Alamat / Nomor HP</option><option>Ejaan Nama / TTL</option><option>Data Orang Tua / Wali</option></select></div>
      <div class="field"><label>Keterangan Koreksi</label><textarea class="textarea" rows="3" placeholder="Tuliskan data yang benar sesuai dokumen resmi..."></textarea></div>
      <div style="display:flex;justify-content:flex-end;gap:0.5rem;">
        <button class="btn" onclick="closeModal()">Batal</button>
        <button class="btn btn-primary" onclick="closeModal();showToast('Pengajuan koreksi data dikirim ke Tata Usaha!', '📨')">Kirim Pengajuan</button>
      </div>
    `
  );
}

function revokeSession(id) {
  D.student.sessions = D.student.sessions.filter((s) => s.id !== id);
  showToast("Sesi perangkat tersebut telah dikeluarkan.", "🔒");
  renderCurrentPage();
}

// ---------------- 17. Notifikasi & Lapor Aman ----------------

function renderNotifikasi() {
  return `
    <div class="card-header">
      <div>
        <h1 style="margin:0;font-size:1.35rem;font-weight:800;">🔔 Pusat Notifikasi Siswa</h1>
        <p class="card-subtitle">Materi baru, tugas baru, pengingat tenggat, nilai terbit, ujian, balasan guru & pengumuman.</p>
      </div>
      <button class="btn btn-sm" onclick="D.notifications.forEach(n=>n.unread=false);renderSidebar();renderCurrentPage()">✓ Tandai Semua Dibaca</button>
    </div>
    <div class="card">
      ${D.notifications
        .map(
          (n) => `
        <div style="display:flex;justify-content:space-between;align-items:center;gap:0.75rem;padding:0.75rem;border-bottom:1px solid #f1f5f9;background:${n.unread ? "#f0f9ff" : "#fff"};cursor:pointer;" onclick="nMarkGo('${n.id}','${n.targetPage}')">
          <div>
            <span class="pill ${n.unread ? "status-submitted" : "status-todo"}">${esc(n.type)}</span>
            <strong style="margin-left:0.45rem;font-size:0.88rem;">${esc(n.title)}</strong>
            <div style="font-size:0.74rem;color:var(--text-muted);margin-top:0.2rem;">${esc(n.time)}</div>
          </div>
          <span style="font-size:0.8rem;color:var(--siswa-indigo);font-weight:700;">Buka →</span>
        </div>`
        )
        .join("")}
    </div>
  `;
}

function nMarkGo(id, target) {
  const n = D.notifications.find((x) => x.id === id);
  if (n) n.unread = false;
  navigate(target);
}

function openSafeReportModal() {
  openModal(
    "🛡️ Lapor Bullying & Aspirasi Aman (SISTLABUM)",
    `
      <div class="banner banner-danger" style="margin-bottom:0.85rem;">
        <span>🛡️</span>
        <span>Identitas pelapor dilindungi. Laporan langsung diteruskan secara rahasia ke Tim BK & Kesiswaan SMP Lab Malang.</span>
      </div>
      <div class="field"><label>Kategori Laporan</label><select class="select"><option>Perundungan / Bullying</option><option>Keamanan Lingkungan Sekolah</option><option>Aspirasi Fasilitas Kelas</option></select></div>
      <div class="field"><label>Kronologi Singkat</label><textarea class="textarea" rows="4" placeholder="Ceritakan kejadian dengan aman..."></textarea></div>
      <div style="display:flex;justify-content:flex-end;gap:0.5rem;">
        <button class="btn" onclick="closeModal()">Batal</button>
        <button class="btn btn-danger" onclick="closeModal();showToast('Laporan aman berhasil dikirim dengan nomor tiket #LR-2026-91.', '🛡️')">Kirim Laporan Aman</button>
      </div>
    `
  );
}

// ---------------- Global Search & Program Switcher ----------------

document.getElementById("program-select").addEventListener("change", (e) => {
  state.program = e.target.value;
  showToast(`Tampilan disesuaikan untuk program: ${D.programs[state.program].label}`, "🎓");
  renderSidebar();
  renderCurrentPage();
});

document.getElementById("global-search").addEventListener("keydown", (e) => {
  if (e.key !== "Enter") return;
  const q = e.target.value.trim().toLowerCase();
  if (!q) return;
  const matchSubj = D.subjects.find((s) => s.name.toLowerCase().includes(q));
  if (matchSubj) return openSubject(matchSubj.id);
  const matchTask = D.assignments.find((a) => a.title.toLowerCase().includes(q));
  if (matchTask) return openAssignmentFromDashboard(matchTask.id);
  const matchBook = D.library.books.find((b) => b.title.toLowerCase().includes(q));
  if (matchBook) {
    state.libraryQuery = q;
    return navigate("perpustakaan");
  }
  const matchNote = D.notes.find((n) => n.title.toLowerCase().includes(q) || n.content.toLowerCase().includes(q));
  if (matchNote) {
    state.plannerTab = "catatan";
    state.noteQuery = q;
    return navigate("planner-catatan");
  }
  showToast(`Menampilkan pencarian "${q}" di Pembelajaran.`, "🔍");
  navigate("pembelajaran");
});

// Initial Boot
renderSidebar();
renderCurrentPage();
