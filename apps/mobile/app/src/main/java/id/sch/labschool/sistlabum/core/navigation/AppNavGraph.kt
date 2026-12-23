package id.sch.labschool.sistlabum.core.navigation

import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.navigation.NavHostController
import androidx.navigation.compose.NavHost
import androidx.navigation.compose.composable
import androidx.navigation.compose.rememberNavController
import id.sch.labschool.sistlabum.features.auth.LoginScreenPlaceholder
import id.sch.labschool.sistlabum.features.teacher.TeacherHomePlaceholder
import id.sch.labschool.sistlabum.features.portal.*

@Composable
fun AppNavGraph(
    navController: NavHostController = rememberNavController()
) {
    NavHost(
        navController = navController,
        startDestination = Screen.Login.route
    ) {
        // 1. Auth & Common
        composable(Screen.Login.route) {
            LoginScreenPlaceholder(
                onLoginSuccess = { role ->
                    when (role) {
                        "guardian" -> navController.navigate(Screen.GuardianHome.route)
                        "teacher" -> navController.navigate(Screen.TeacherHome.route)
                        "student" -> navController.navigate(Screen.StudentHome.route)
                        else -> navController.navigate(Screen.Login.route)
                    }
                }
            )
        }
        composable(Screen.Notifications.route) { StudentFeature("Notifikasi", "Pengumuman, tugas, presensi, dan pesan sekolah.", navController, Screen.Notifications.route) }
        composable(Screen.Profile.route) { StudentFeature("Profil", "Profil akun, keamanan, perangkat, dan preferensi notifikasi.", navController, Screen.Profile.route) }
        composable(Screen.Announcements.route) { StudentFeature("Pengumuman", "Informasi resmi dari sekolah.", navController, Screen.Announcements.route) }

        // 2. Guardian (Ortu). No operational CBT route is exposed in mobile.
        composable(Screen.GuardianHome.route) {
            GuardianHome(navController)
        }
        composable(Screen.GuardianChildren.route) { GuardianMenu(navController) }
        composable(Screen.GuardianAttendance.route) { GuardianFeature("Presensi Anak", "Kalender presensi, riwayat, dan pengajuan izin dengan kamera.", navController, Screen.GuardianAttendance.route) }
        composable(Screen.GuardianGrades.route) { GuardianFeature("Nilai & E-Rapor", "Nilai, rapor semester, progress report, dan unduh dokumen.", navController, Screen.GuardianGrades.route) }
        composable(Screen.GuardianInvoices.route) { GuardianFeature("Biaya Sekolah", "Tagihan, virtual account, bukti pembayaran, dan kuitansi.", navController, Screen.GuardianInvoices.route) }
        composable(Screen.GuardianCounseling.route) { GuardianFeature("Konseling", "Kartu keselamatan dan komunikasi dengan wali kelas/BK.", navController, Screen.GuardianCounseling.route) }
        composable(Screen.GuardianLeaveRequests.route) { GuardianFeature("Izin Anak", "Pengajuan izin, kamera, status persetujuan, dan riwayat.", navController, Screen.GuardianLeaveRequests.route) }
        composable(Screen.GuardianProgressReport.route) { GuardianFeature("Progres Anak", "Progress report, tahfidz, dan program khusus.", navController, Screen.GuardianProgressReport.route) }
        composable(Screen.GuardianPoints.route) { GuardianFeature("Poin & Karakter", "Poin, catatan karakter, dan apresiasi.", navController, Screen.GuardianPoints.route) }
        composable(Screen.GuardianContactTeacher.route) { GuardianFeature("Hubungi Wali Kelas", "Pesan dan komunikasi dengan guru.", navController, Screen.GuardianContactTeacher.route) }

        // 3. Teacher (Guru)
        composable(Screen.TeacherHome.route) {
            TeacherHomePlaceholder()
        }

        // 4. Student (Siswa). CBT intentionally remains outside this app.
        composable(Screen.StudentHome.route) {
            StudentHome(navController)
        }
        composable(Screen.StudentCourses.route) { StudentFeature("Belajar", "Daftar mata pelajaran, materi, progres, diskusi, dan perpustakaan.", navController, Screen.StudentCourses.route) }
        composable(Screen.StudentAssignments.route) { StudentFeature("Tugas", "Daftar tugas, detail, draf lokal, dan pengumpulan jawaban.", navController, Screen.StudentAssignments.route) }
        composable(Screen.StudentGrades.route) { StudentFeature("Nilai", "Nilai mapel, rapor, dan status publikasi.", navController, Screen.StudentGrades.route) }
        composable(Screen.StudentSchedule.route) { StudentFeature("Jadwal & Kalender", "Jadwal pelajaran, agenda, dan pengumuman sekolah.", navController, Screen.StudentSchedule.route) }
        composable(Screen.StudentDigitalCard.route) { StudentFeature("Kartu Pelajar Digital", "Identitas siswa, QR, dan dokumen resmi.", navController, Screen.StudentDigitalCard.route) }
        composable(Screen.StudentProgram.route) { StudentMenu(navController) }
        composable(Screen.StudentDocuments.route) { StudentFeature("Dokumen", "Dokumen sekolah dan arsip siswa.", navController, Screen.StudentDocuments.route) }
        composable(Screen.StudentDiscussions.route) { StudentFeature("Diskusi & Pesan", "Diskusi pembelajaran dan pesan sekolah.", navController, Screen.StudentDiscussions.route) }
        composable(Screen.StudentLibrary.route) { StudentFeature("Perpustakaan", "Katalog dan peminjaman buku.", navController, Screen.StudentLibrary.route) }
        composable(Screen.StudentCounseling.route) { StudentFeature("Konseling", "Dukungan aman untuk siswa.", navController, Screen.StudentCounseling.route) }
    }
}
