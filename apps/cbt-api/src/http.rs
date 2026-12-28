use std::sync::Arc;

use axum::{
    extract::State,
    http::{header, HeaderValue, StatusCode},
    middleware,
    response::IntoResponse,
    routing::get,
    Json, Router,
};
use serde::Serialize;
use tower_http::{cors::CorsLayer, trace::TraceLayer};
use uuid::Uuid;

use crate::auth;
use crate::config::Config;
use crate::db;
use crate::exam;
use crate::grading;
use crate::integration;
use crate::proctor;
use crate::question_bank;
use crate::session;
use sqlx::PgPool;

#[derive(Clone)]
pub struct AppState {
    pub config: Arc<Config>,
    pub pool: Option<PgPool>,
}

#[derive(Debug, Serialize)]
pub struct HealthResponse {
    pub status: &'static str,
    pub service: String,
    pub version: String,
    pub request_id: String,
}

#[derive(Debug, Serialize)]
pub struct ReadinessResponse {
    pub status: &'static str,
    pub service: String,
    pub version: String,
    pub request_id: String,
    pub checks: ReadinessChecks,
}

#[derive(Debug, Serialize)]
pub struct ReadinessChecks {
    pub configuration: &'static str,
    pub database: &'static str,
    pub identity_provider: &'static str,
    pub missing_configuration: Vec<&'static str>,
}

pub fn router(config: Config, pool: Option<PgPool>) -> Router {
    let allowed_origins = config
        .allowed_origins
        .iter()
        .filter_map(|origin| origin.parse::<HeaderValue>().ok())
        .collect::<Vec<_>>();
    let state = AppState {
        config: Arc::new(config),
        pool,
    };
    integration::spawn_worker(state.clone());

    let cors = CorsLayer::new()
        .allow_origin(allowed_origins)
        .allow_methods([http::Method::GET, http::Method::OPTIONS])
        .allow_headers([
            header::ACCEPT,
            header::CONTENT_TYPE,
            header::HeaderName::from_static("x-request-id"),
        ]);

    Router::new()
        .route("/health", get(health))
        .route("/ready", get(readiness))
        .route("/auth/login", get(auth::login))
        .route("/auth/callback", get(auth::callback))
        .route("/auth/logout", axum::routing::post(auth::logout))
        .route("/me", get(auth::me))
        .route(
            "/question-banks",
            get(question_bank::list_banks).post(question_bank::create_bank),
        )
        .route(
            "/questions",
            axum::routing::post(question_bank::create_question),
        )
        .route("/questions/{question_id}", get(question_bank::get_question))
        .route(
            "/questions/{question_id}/key",
            axum::routing::put(question_bank::set_key),
        )
        .route(
            "/questions/{question_id}/finalize",
            axum::routing::post(question_bank::finalize_question),
        )
        .route(
            "/imports/questions",
            axum::routing::post(question_bank::validate_import),
        )
        .route(
            "/media/prepare",
            axum::routing::post(question_bank::prepare_media),
        )
        .route("/exams", get(exam::list_exams).post(exam::create_exam))
        .route(
            "/exams/{exam_id}/questions",
            axum::routing::post(exam::add_question),
        )
        .route(
            "/exams/{exam_id}/participants",
            axum::routing::post(exam::add_participants),
        )
        .route(
            "/exams/{exam_id}/rooms",
            axum::routing::post(exam::add_room),
        )
        .route(
            "/exams/{exam_id}/rooms/{room_id}/token",
            axum::routing::post(exam::issue_token),
        )
        .route("/exams/{exam_id}/readiness", get(exam::readiness))
        .route(
            "/exams/{exam_id}/publish",
            axum::routing::post(exam::publish),
        )
        .route("/student/exams/eligible", get(session::eligible))
        .route(
            "/student/exams/{exam_id}/start",
            axum::routing::post(session::start),
        )
        .route("/student/sessions/{session_id}", get(session::get_session))
        .route(
            "/student/sessions/{session_id}/questions",
            get(session::questions),
        )
        .route(
            "/student/sessions/{session_id}/answers/{question_id}",
            axum::routing::put(session::save_answer),
        )
        .route(
            "/student/sessions/{session_id}/heartbeat",
            axum::routing::post(session::heartbeat),
        )
        .route(
            "/student/sessions/{session_id}/submit/prepare",
            axum::routing::post(session::submit_prepare),
        )
        .route(
            "/student/sessions/{session_id}/submit",
            axum::routing::post(session::submit),
        )
        .route(
            "/student/sessions/{session_id}/receipt",
            get(session::receipt),
        )
        .route("/proctor/rooms", get(proctor::list_rooms))
        .route("/proctor/rooms/{room_id}/monitor", get(proctor::monitor))
        .route("/proctor/rooms/{room_id}/events", get(proctor::events))
        .route("/proctor/rooms/{room_id}/stream", get(proctor::stream))
        .route(
            "/proctor/rooms/{room_id}/actions",
            axum::routing::post(proctor::action),
        )
        .route(
            "/proctor/rooms/{room_id}/close",
            axum::routing::post(proctor::close_room),
        )
        .route(
            "/student/sessions/{session_id}/violations",
            axum::routing::post(proctor::record_violation),
        )
        .route("/grading/tasks", get(grading::list_tasks))
        .route(
            "/grading/tasks/{task_id}",
            axum::routing::put(grading::grade_task),
        )
        .route(
            "/exams/{exam_id}/calculate",
            axum::routing::post(grading::calculate),
        )
        .route("/exams/{exam_id}/results", get(grading::results))
        .route(
            "/exams/{exam_id}/approvals",
            axum::routing::post(grading::approve),
        )
        .route(
            "/exams/{exam_id}/grade-sync",
            axum::routing::post(grading::create_sync),
        )
        .route("/grade-sync/jobs/{job_id}", get(grading::sync_job))
        .with_state(state)
        .layer(middleware::from_fn(security_headers))
        .layer(middleware::from_fn(request_id_middleware))
        .layer(cors)
        .layer(TraceLayer::new_for_http())
}

async fn health(State(state): State<AppState>, request_id: RequestId) -> impl IntoResponse {
    Json(HealthResponse {
        status: "ok",
        service: state.config.app_name.clone(),
        version: state.config.api_version.clone(),
        request_id: request_id.0,
    })
}

async fn readiness(State(state): State<AppState>, request_id: RequestId) -> impl IntoResponse {
    let missing_configuration = state.config.missing_readiness_config();
    let configuration_ok = missing_configuration.is_empty();
    let database_ok = configuration_ok && db::ping(state.pool.as_ref()).await;
    let status = if configuration_ok && database_ok {
        "ready"
    } else {
        "not_ready"
    };

    let response = ReadinessResponse {
        status,
        service: state.config.app_name.clone(),
        version: state.config.api_version.clone(),
        request_id: request_id.0,
        checks: ReadinessChecks {
            configuration: if configuration_ok { "ok" } else { "missing" },
            database: if database_ok {
                "ok"
            } else if state.config.database_url.is_some() {
                "unreachable"
            } else {
                "not_configured"
            },
            identity_provider: if state.config.oidc_issuer.is_some() {
                "configured"
            } else {
                "not_configured"
            },
            missing_configuration,
        },
    };

    (
        if configuration_ok {
            StatusCode::OK
        } else {
            StatusCode::SERVICE_UNAVAILABLE
        },
        Json(response),
    )
}

#[derive(Debug)]
struct RequestId(String);

impl<S> axum::extract::FromRequestParts<S> for RequestId
where
    S: Send + Sync,
{
    type Rejection = StatusCode;

    async fn from_request_parts(
        parts: &mut axum::http::request::Parts,
        _state: &S,
    ) -> Result<Self, Self::Rejection> {
        let request_id = parts
            .headers
            .get("x-request-id")
            .and_then(|value| value.to_str().ok())
            .map(ToOwned::to_owned)
            .unwrap_or_else(|| Uuid::new_v4().to_string());

        Ok(Self(request_id))
    }
}

async fn security_headers(
    request: axum::http::Request<axum::body::Body>,
    next: middleware::Next,
) -> impl IntoResponse {
    let mut response = next.run(request).await;
    let headers = response.headers_mut();
    headers.insert(
        header::X_CONTENT_TYPE_OPTIONS,
        HeaderValue::from_static("nosniff"),
    );
    headers.insert(
        header::REFERRER_POLICY,
        HeaderValue::from_static("no-referrer"),
    );
    headers.insert(
        header::HeaderName::from_static("content-security-policy"),
        HeaderValue::from_static("default-src 'none'; frame-ancestors 'none'"),
    );
    headers.insert(
        header::HeaderName::from_static("cache-control"),
        HeaderValue::from_static("no-store"),
    );
    response
}

async fn request_id_middleware(
    mut request: axum::http::Request<axum::body::Body>,
    next: middleware::Next,
) -> impl IntoResponse {
    let request_id = request
        .headers()
        .get("x-request-id")
        .and_then(|value| value.to_str().ok())
        .filter(|value| !value.is_empty() && value.len() <= 128)
        .map(ToOwned::to_owned)
        .unwrap_or_else(|| Uuid::new_v4().to_string());

    if let Ok(header_value) = HeaderValue::from_str(&request_id) {
        request.headers_mut().insert(
            header::HeaderName::from_static("x-request-id"),
            header_value.clone(),
        );
        let mut response = next.run(request).await;
        response.headers_mut().insert(
            header::HeaderName::from_static("x-request-id"),
            header_value,
        );
        return response;
    }

    next.run(request).await
}

#[cfg(test)]
mod tests {
    use axum::body::Body;
    use http::{Request, StatusCode};
    use serde_json::Value;
    use tower::ServiceExt;

    use super::*;

    fn test_config() -> Config {
        Config {
            app_name: "test-cbt-api".to_owned(),
            app_env: "test".to_owned(),
            bind_addr: "127.0.0.1:0".to_owned(),
            api_version: "0.1.0-test".to_owned(),
            database_url: Some("postgres://test".to_owned()),
            database_max_connections: 1,
            run_migrations: false,
            oidc_issuer: Some("https://idp.test".to_owned()),
            oidc_authorization_endpoint: Some("https://idp.test/authorize".to_owned()),
            oidc_client_id: Some("cbt-test".to_owned()),
            oidc_redirect_uri: Some("http://localhost:8090/auth/callback".to_owned()),
            oidc_client_secret: None,
            session_secret: Some("test-only-secret".to_owned()),
            session_ttl_minutes: 720,
            allowed_origins: vec!["http://localhost:3000".to_owned()],
            laravel_base_url: None,
            laravel_service_token: None,
            integration_poll_seconds: 5,
        }
    }

    #[tokio::test]
    async fn be_cbt_01_health_returns_liveness_and_request_id() {
        let response = router(test_config(), None)
            .oneshot(
                Request::builder()
                    .uri("/health")
                    .body(Body::empty())
                    .unwrap(),
            )
            .await
            .unwrap();

        assert_eq!(response.status(), StatusCode::OK);
        assert!(response.headers().contains_key("x-request-id"));
        assert_eq!(
            response.headers().get("x-content-type-options").unwrap(),
            "nosniff"
        );

        let body = axum::body::to_bytes(response.into_body(), usize::MAX)
            .await
            .unwrap();
        let json: Value = serde_json::from_slice(&body).unwrap();
        assert_eq!(json["status"], "ok");
        assert_eq!(json["service"], "test-cbt-api");
    }

    #[tokio::test]
    async fn be_cbt_01_readiness_requires_database_and_oidc_configuration() {
        let mut config = test_config();
        config.database_url = None;
        config.oidc_issuer = None;

        let response = router(config, None)
            .oneshot(
                Request::builder()
                    .uri("/ready")
                    .body(Body::empty())
                    .unwrap(),
            )
            .await
            .unwrap();

        assert_eq!(response.status(), StatusCode::SERVICE_UNAVAILABLE);
        let body = axum::body::to_bytes(response.into_body(), usize::MAX)
            .await
            .unwrap();
        let json: Value = serde_json::from_slice(&body).unwrap();
        assert_eq!(json["status"], "not_ready");
        assert_eq!(json["checks"]["configuration"], "missing");
        assert_eq!(
            json["checks"]["missing_configuration"]
                .as_array()
                .unwrap()
                .len(),
            2
        );
    }

    #[tokio::test]
    async fn be_cbt_03_me_requires_a_database_backed_session_cookie() {
        let response = router(test_config(), None)
            .oneshot(Request::builder().uri("/me").body(Body::empty()).unwrap())
            .await
            .unwrap();

        assert_eq!(response.status(), StatusCode::UNAUTHORIZED);
    }

    #[tokio::test]
    async fn be_cbt_03_login_rejects_open_redirect() {
        let response = router(test_config(), None)
            .oneshot(
                Request::builder()
                    .uri("/auth/login?return_to=https%3A%2F%2Fattacker.example")
                    .body(Body::empty())
                    .unwrap(),
            )
            .await
            .unwrap();

        assert_eq!(response.status(), StatusCode::BAD_REQUEST);
    }
}
