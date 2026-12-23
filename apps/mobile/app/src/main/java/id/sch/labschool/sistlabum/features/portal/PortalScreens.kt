package id.sch.labschool.sistlabum.features.portal

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.AccountBalanceWallet
import androidx.compose.material.icons.filled.Assignment
import androidx.compose.material.icons.filled.CalendarMonth
import androidx.compose.material.icons.filled.Chat
import androidx.compose.material.icons.filled.ChildCare
import androidx.compose.material.icons.filled.Description
import androidx.compose.material.icons.filled.EventAvailable
import androidx.compose.material.icons.filled.Folder
import androidx.compose.material.icons.filled.Home
import androidx.compose.material.icons.filled.MenuBook
import androidx.compose.material.icons.filled.Notifications
import androidx.compose.material.icons.filled.Person
import androidx.compose.material.icons.filled.QrCode
import androidx.compose.material.icons.filled.Star
import androidx.compose.material.icons.filled.Timeline
import androidx.compose.material3.Card
import androidx.compose.material3.CardDefaults
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.NavigationBar
import androidx.compose.material3.NavigationBarItem
import androidx.compose.material3.Scaffold
import androidx.compose.material3.Text
import androidx.compose.material3.TopAppBar
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.navigation.NavHostController
import id.sch.labschool.sistlabum.core.navigation.Screen

data class PortalNavItem(val label: String, val icon: ImageVector, val route: String)

private val studentTabs = listOf(
    PortalNavItem("Beranda", Icons.Default.Home, Screen.StudentHome.route),
    PortalNavItem("Belajar", Icons.Default.MenuBook, Screen.StudentCourses.route),
    PortalNavItem("Tugas", Icons.Default.Assignment, Screen.StudentAssignments.route),
    PortalNavItem("Nilai", Icons.Default.Star, Screen.StudentGrades.route),
    PortalNavItem("Menu", Icons.Default.Folder, Screen.StudentProgram.route),
)

private val guardianTabs = listOf(
    PortalNavItem("Beranda", Icons.Default.Home, Screen.GuardianHome.route),
    PortalNavItem("Presensi", Icons.Default.EventAvailable, Screen.GuardianAttendance.route),
    PortalNavItem("Nilai", Icons.Default.Star, Screen.GuardianGrades.route),
    PortalNavItem("Biaya", Icons.Default.AccountBalanceWallet, Screen.GuardianInvoices.route),
    PortalNavItem("Menu", Icons.Default.Folder, Screen.GuardianChildren.route),
)

@Composable
fun StudentPortalScreen(
    title: String,
    route: String,
    navController: NavHostController,
    content: @Composable () -> Unit,
) {
    PortalShell(title, route, studentTabs, navController, content, accent = MaterialTheme.colorScheme.primary)
}

@Composable
fun GuardianPortalScreen(
    title: String,
    route: String,
    navController: NavHostController,
    content: @Composable () -> Unit,
) {
    PortalShell(title, route, guardianTabs, navController, content, accent = MaterialTheme.colorScheme.secondary)
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
private fun PortalShell(
    title: String,
    route: String,
    tabs: List<PortalNavItem>,
    navController: NavHostController,
    content: @Composable () -> Unit,
    accent: androidx.compose.ui.graphics.Color,
) {
    Scaffold(
        topBar = {
            TopAppBar(
                title = { Text(title, fontWeight = FontWeight.Bold) },
                actions = {
                    IconButton(onClick = { navController.navigate(Screen.Notifications.route) }) {
                        Icon(Icons.Default.Notifications, contentDescription = "Notifikasi")
                    }
                    IconButton(onClick = { navController.navigate(Screen.Profile.route) }) {
                        Icon(Icons.Default.Person, contentDescription = "Profil")
                    }
                },
            )
        },
        bottomBar = {
            NavigationBar {
                tabs.forEach { item ->
                    NavigationBarItem(
                        selected = route == item.route,
                        onClick = { navController.navigate(item.route) { launchSingleTop = true } },
                        icon = { Icon(item.icon, contentDescription = item.label) },
                        label = { Text(item.label) },
                    )
                }
            }
        },
    ) { padding ->
        Column(Modifier.fillMaxSize().padding(padding).padding(horizontal = 16.dp)) { content() }
    }
}

@Composable
fun HomeFeatureCard(title: String, description: String, icon: ImageVector, onClick: () -> Unit) {
    Card(
        onClick = onClick,
        modifier = Modifier.fillMaxWidth(),
        colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surface),
    ) {
        Row(Modifier.padding(16.dp), verticalAlignment = Alignment.CenterVertically) {
            Icon(icon, contentDescription = null, tint = MaterialTheme.colorScheme.primary)
            Column(Modifier.padding(start = 12.dp).weight(1f)) {
                Text(title, style = MaterialTheme.typography.titleMedium, fontWeight = FontWeight.Bold)
                Text(description, style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
            }
        }
    }
}

@Composable
fun EmptyFeatureScreen(title: String, description: String) {
    Column(
        Modifier.fillMaxSize().padding(vertical = 20.dp),
        verticalArrangement = Arrangement.spacedBy(12.dp),
    ) {
        Text(title, style = MaterialTheme.typography.headlineSmall, fontWeight = FontWeight.Bold)
        Text(description, color = MaterialTheme.colorScheme.onSurfaceVariant)
        Card(Modifier.fillMaxWidth()) { Text("Belum ada data untuk ditampilkan.", Modifier.padding(16.dp)) }
    }
}

@Composable
fun StudentHome(nav: NavHostController) {
    StudentPortalScreen("Beranda Siswa", Screen.StudentHome.route, nav) {
        LazyColumn(verticalArrangement = Arrangement.spacedBy(12.dp), modifier = Modifier.fillMaxSize().padding(top = 12.dp)) {
            item { Text("Halo, Siswa!", style = MaterialTheme.typography.headlineSmall, fontWeight = FontWeight.Bold) }
            item { Text("Pantau belajar, tugas, nilai, dan kegiatan sekolahmu dalam satu aplikasi.") }
            item { HomeFeatureCard("Pembelajaran", "Mapel, materi, progres, dan diskusi", Icons.Default.MenuBook) { nav.navigate(Screen.StudentCourses.route) } }
            item { HomeFeatureCard("Tugas & Modul", "Lihat tugas, simpan draf, dan kumpulkan jawaban", Icons.Default.Assignment) { nav.navigate(Screen.StudentAssignments.route) } }
            item { HomeFeatureCard("Jadwal & Kalender", "Jadwal kelas dan agenda sekolah", Icons.Default.CalendarMonth) { nav.navigate(Screen.StudentSchedule.route) } }
            item { HomeFeatureCard("Nilai & Rapor", "Nilai mapel dan progres belajar", Icons.Default.Star) { nav.navigate(Screen.StudentGrades.route) } }
            item { HomeFeatureCard("Kartu Pelajar Digital", "Tampilkan identitas dan QR", Icons.Default.QrCode) { nav.navigate(Screen.StudentDigitalCard.route) } }
            item { HomeFeatureCard("Lapor Aman", "Hubungi BK untuk dukungan siswa", Icons.Default.Chat) { nav.navigate(Screen.StudentCounseling.route) } }
        }
    }
}

@Composable
fun GuardianHome(nav: NavHostController) {
    GuardianPortalScreen("Beranda Orang Tua", Screen.GuardianHome.route, nav) {
        LazyColumn(verticalArrangement = Arrangement.spacedBy(12.dp), modifier = Modifier.fillMaxSize().padding(top = 12.dp)) {
            item { Text("Selamat datang, Orang Tua", style = MaterialTheme.typography.headlineSmall, fontWeight = FontWeight.Bold) }
            item { Text("Pantau perkembangan anak, presensi, nilai, biaya, dan komunikasi sekolah.") }
            item { HomeFeatureCard("Anak Saya", "Pilih anak dan lihat ringkasan terbaru", Icons.Default.ChildCare) { nav.navigate(Screen.GuardianChildren.route) } }
            item { HomeFeatureCard("Presensi", "Kalender kehadiran dan pengajuan izin", Icons.Default.EventAvailable) { nav.navigate(Screen.GuardianAttendance.route) } }
            item { HomeFeatureCard("Nilai & E-Rapor", "Nilai, rapor semester, dan progres", Icons.Default.Star) { nav.navigate(Screen.GuardianGrades.route) } }
            item { HomeFeatureCard("Biaya Sekolah", "Tagihan, pembayaran, dan kuitansi", Icons.Default.AccountBalanceWallet) { nav.navigate(Screen.GuardianInvoices.route) } }
            item { HomeFeatureCard("Konseling & Wali Kelas", "Hubungi sekolah dengan aman", Icons.Default.Chat) { nav.navigate(Screen.GuardianCounseling.route) } }
        }
    }
}

@Composable
fun StudentFeature(title: String, description: String, nav: NavHostController, route: String) = StudentPortalScreen(title, route, nav) {
    EmptyFeatureScreen(title, description)
}

@Composable
fun GuardianFeature(title: String, description: String, nav: NavHostController, route: String) = GuardianPortalScreen(title, route, nav) {
    EmptyFeatureScreen(title, description)
}

@Composable
fun StudentMenu(nav: NavHostController) = StudentPortalScreen("Menu Siswa", Screen.StudentProgram.route, nav) {
    LazyColumn(verticalArrangement = Arrangement.spacedBy(10.dp), modifier = Modifier.fillMaxSize().padding(top = 12.dp)) {
        item { Text("Layanan Siswa", style = MaterialTheme.typography.headlineSmall, fontWeight = FontWeight.Bold) }
        item { HomeFeatureCard("Kartu Pelajar Digital", "Identitas dan QR", Icons.Default.QrCode) { nav.navigate(Screen.StudentDigitalCard.route) } }
        item { HomeFeatureCard("Dokumen", "Arsip dan dokumen resmi", Icons.Default.Description) { nav.navigate(Screen.StudentDocuments.route) } }
        item { HomeFeatureCard("Perpustakaan", "Katalog dan peminjaman", Icons.Default.MenuBook) { nav.navigate(Screen.StudentLibrary.route) } }
        item { HomeFeatureCard("Diskusi & Pesan", "Komunikasi pembelajaran", Icons.Default.Chat) { nav.navigate(Screen.StudentDiscussions.route) } }
        item { HomeFeatureCard("Program Khusus & Poin", "Progres program dan apresiasi", Icons.Default.Star) { nav.navigate(Screen.StudentPoints.route) } }
        item { HomeFeatureCard("Konseling Aman", "Hubungi BK", Icons.Default.Chat) { nav.navigate(Screen.StudentCounseling.route) } }
    }
}

@Composable
fun GuardianMenu(nav: NavHostController) = GuardianPortalScreen("Menu Orang Tua", Screen.GuardianChildren.route, nav) {
    LazyColumn(verticalArrangement = Arrangement.spacedBy(10.dp), modifier = Modifier.fillMaxSize().padding(top = 12.dp)) {
        item { Text("Layanan Orang Tua", style = MaterialTheme.typography.headlineSmall, fontWeight = FontWeight.Bold) }
        item { HomeFeatureCard("Pilih Anak", "Multi-anak switcher dan profil", Icons.Default.ChildCare) { nav.navigate(Screen.GuardianChildren.route) } }
        item { HomeFeatureCard("Izin & Keperluan", "Ajukan izin dengan kamera", Icons.Default.EventAvailable) { nav.navigate(Screen.GuardianLeaveRequests.route) } }
        item { HomeFeatureCard("Progres & Karakter", "Progress report, tahfidz, dan catatan", Icons.Default.Timeline) { nav.navigate(Screen.GuardianProgressReport.route) } }
        item { HomeFeatureCard("Poin & Apresiasi", "Poin dan perkembangan anak", Icons.Default.Star) { nav.navigate(Screen.GuardianPoints.route) } }
        item { HomeFeatureCard("Hubungi Wali Kelas", "Komunikasi dengan sekolah", Icons.Default.Chat) { nav.navigate(Screen.GuardianContactTeacher.route) } }
        item { HomeFeatureCard("Konseling", "Dukungan aman untuk keluarga", Icons.Default.Chat) { nav.navigate(Screen.GuardianCounseling.route) } }
    }
}
