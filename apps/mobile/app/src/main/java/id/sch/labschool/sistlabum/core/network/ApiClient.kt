package id.sch.labschool.sistlabum.core.network

import retrofit2.Response
import retrofit2.http.Body
import retrofit2.http.GET
import retrofit2.http.POST
import retrofit2.http.Path

data class LoginRequest(val identifier: String, val password: String, val deviceName: String? = null)
data class LoginResponse(val accessToken: String, val refreshToken: String, val user: MobileUser)
data class MobileUser(val id: String, val name: String, val role: String)
data class ApiEnvelope<T>(val data: T? = null, val message: String? = null)

/** Single API contract for the Student/Guardian mobile portal. CBT is intentionally absent. */
interface SistLabumApi {
    @POST("auth/login") suspend fun login(@Body request: LoginRequest): Response<ApiEnvelope<LoginResponse>>
    @POST("auth/refresh") suspend fun refresh(@Body body: Map<String, String>): Response<ApiEnvelope<LoginResponse>>
    @GET("me/student-dashboard") suspend fun studentDashboard(): Response<ApiEnvelope<Map<String, Any>>>
    @GET("me/courses") suspend fun studentCourses(): Response<ApiEnvelope<Map<String, Any>>>
    @GET("me/tasks") suspend fun studentTasks(): Response<ApiEnvelope<Map<String, Any>>>
    @GET("me/grades") suspend fun studentGrades(): Response<ApiEnvelope<Map<String, Any>>>
    @GET("me/schedule") suspend fun studentSchedule(): Response<ApiEnvelope<Map<String, Any>>>
    @GET("me/notifications") suspend fun notifications(): Response<ApiEnvelope<Map<String, Any>>>
    @GET("me/children") suspend fun children(): Response<ApiEnvelope<Map<String, Any>>>
    @GET("me/children/{child}/attendance") suspend fun childAttendance(@Path("child") childId: String): Response<ApiEnvelope<Map<String, Any>>>
    @GET("me/children/{child}/grades") suspend fun childGrades(@Path("child") childId: String): Response<ApiEnvelope<Map<String, Any>>>
    @GET("me/children/{child}/report-cards") suspend fun childReportCards(@Path("child") childId: String): Response<ApiEnvelope<Map<String, Any>>>
    @GET("me/children/{child}/invoices") suspend fun childInvoices(@Path("child") childId: String): Response<ApiEnvelope<Map<String, Any>>>
    @GET("me/children/{child}/progress-reports") suspend fun childProgress(@Path("child") childId: String): Response<ApiEnvelope<Map<String, Any>>>
    @GET("me/children/{child}/character-notes") suspend fun childCharacter(@Path("child") childId: String): Response<ApiEnvelope<Map<String, Any>>>
}
