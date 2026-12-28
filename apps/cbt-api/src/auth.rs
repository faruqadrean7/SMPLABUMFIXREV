use axum::{
    extract::{FromRequestParts, Query, State},
    http::{request::Parts, HeaderValue, StatusCode},
    response::{IntoResponse, Redirect},
    Json,
};
use base64::{engine::general_purpose::URL_SAFE_NO_PAD, Engine};
use chacha20poly1305::{
    aead::{Aead, KeyInit},
    ChaCha20Poly1305, Key, Nonce as CryptoNonce,
};
use openidconnect::{
    core::{CoreClient, CoreProviderMetadata},
    reqwest, AccessTokenHash, AuthorizationCode, ClientId, ClientSecret, IssuerUrl, Nonce,
    OAuth2TokenResponse, PkceCodeVerifier, RedirectUrl, TokenResponse,
};
use serde::{Deserialize, Serialize};
use sha2::{Digest, Sha256};
use sqlx::FromRow;
use url::Url;
use uuid::Uuid;

use crate::http::AppState;

const SESSION_COOKIE: &str = "cbt_session";
const STATE_TTL_MINUTES: i64 = 5;

#[derive(Debug, Deserialize)]
pub struct LoginQuery {
    pub return_to: Option<String>,
}

#[derive(Debug, Deserialize)]
pub struct CallbackQuery {
    pub code: Option<String>,
    pub state: Option<String>,
    pub error: Option<String>,
}

#[derive(Debug, Serialize)]
pub struct AuthError {
    pub code: &'static str,
    pub message: &'static str,
}

#[derive(Clone, Debug, FromRow)]
pub struct AuthSession {
    pub id: Uuid,
    pub school_id: Uuid,
    pub user_external_id: Uuid,
    pub role: String,
}

#[derive(Debug, FromRow)]
struct OidcStateRow {
    nonce_hash: String,
    nonce_encrypted: String,
    pkce_verifier_encrypted: String,
    return_to: String,
}

#[derive(Debug, FromRow)]
struct IdentityRow {
    school_id: Uuid,
    user_external_id: Uuid,
    role: String,
}

pub async fn login(
    State(state): State<AppState>,
    Query(query): Query<LoginQuery>,
) -> impl IntoResponse {
    let return_to = query.return_to.unwrap_or_else(|| "/".to_owned());
    if !state.config.is_allowed_return_to(&return_to) {
        return (
            StatusCode::BAD_REQUEST,
            Json(AuthError {
                code: "INVALID_RETURN_TO",
                message: "Tujuan kembali login tidak diizinkan.",
            }),
        )
            .into_response();
    }

    if !state.config.oidc_login_ready() || state.pool.is_none() {
        return (
            StatusCode::SERVICE_UNAVAILABLE,
            Json(AuthError {
                code: "OIDC_NOT_READY",
                message: "Login sekolah belum dikonfigurasi lengkap.",
            }),
        )
            .into_response();
    }

    let state_value = Uuid::new_v4().to_string();
    let nonce = Uuid::new_v4().to_string();
    let verifier = Uuid::new_v4().to_string() + &Uuid::new_v4().to_string();
    let challenge = code_challenge(&verifier);
    let Some(session_secret) = state.config.session_secret.as_deref() else {
        unreachable!("session secret was checked above");
    };
    let Ok(encrypted_verifier) = encrypt_secret(&verifier, session_secret) else {
        return (
            StatusCode::INTERNAL_SERVER_ERROR,
            Json(AuthError {
                code: "SESSION_CRYPTO_UNAVAILABLE",
                message: "Sesi login tidak dapat diamankan.",
            }),
        )
            .into_response();
    };
    let Ok(encrypted_nonce) = encrypt_secret(&nonce, session_secret) else {
        return (
            StatusCode::INTERNAL_SERVER_ERROR,
            Json(AuthError {
                code: "SESSION_CRYPTO_UNAVAILABLE",
                message: "Sesi login tidak dapat diamankan.",
            }),
        )
            .into_response();
    };
    let Some(pool) = state.pool.as_ref() else {
        unreachable!("pool was checked above");
    };

    let insert_result = sqlx::query(
        "INSERT INTO cbt_oidc_states (state_hash, nonce_hash, nonce_encrypted, pkce_verifier_encrypted, return_to, expires_at) VALUES ($1, $2, $3, $4, $5, now() + ($6::text || ' minutes')::interval)",
    )
    .bind(hash_value(&state_value))
    .bind(hash_value(&nonce))
    .bind(encrypted_nonce)
    .bind(encrypted_verifier)
    .bind(return_to)
    .bind(STATE_TTL_MINUTES)
    .execute(pool)
    .await;

    if insert_result.is_err() {
        return (
            StatusCode::SERVICE_UNAVAILABLE,
            Json(AuthError {
                code: "OIDC_STATE_UNAVAILABLE",
                message: "Sesi login belum dapat disiapkan.",
            }),
        )
            .into_response();
    }

    let Some(endpoint) = state.config.oidc_authorization_endpoint.as_deref() else {
        unreachable!("OIDC endpoint was checked above");
    };
    let Some(client_id) = state.config.oidc_client_id.as_deref() else {
        unreachable!("OIDC client id was checked above");
    };
    let Some(redirect_uri) = state.config.oidc_redirect_uri.as_deref() else {
        unreachable!("OIDC redirect URI was checked above");
    };

    let Ok(mut authorization_url) = Url::parse(endpoint) else {
        return (
            StatusCode::INTERNAL_SERVER_ERROR,
            Json(AuthError {
                code: "OIDC_ENDPOINT_INVALID",
                message: "Konfigurasi penyedia login tidak valid.",
            }),
        )
            .into_response();
    };
    authorization_url
        .query_pairs_mut()
        .append_pair("response_type", "code")
        .append_pair("client_id", client_id)
        .append_pair("redirect_uri", redirect_uri)
        .append_pair("scope", "openid profile")
        .append_pair("state", &state_value)
        .append_pair("nonce", &nonce)
        .append_pair("code_challenge", &challenge)
        .append_pair("code_challenge_method", "S256");

    Redirect::temporary(authorization_url.as_str()).into_response()
}

pub async fn callback(
    State(state): State<AppState>,
    Query(query): Query<CallbackQuery>,
) -> impl IntoResponse {
    if query.error.is_some() {
        return (
            StatusCode::UNAUTHORIZED,
            Json(AuthError {
                code: "OIDC_DENIED",
                message: "Login sekolah dibatalkan atau ditolak.",
            }),
        )
            .into_response();
    }

    if query.code.as_deref().unwrap_or_default().is_empty()
        || query.state.as_deref().unwrap_or_default().is_empty()
    {
        return (
            StatusCode::BAD_REQUEST,
            Json(AuthError {
                code: "OIDC_CALLBACK_INVALID",
                message: "Callback login tidak lengkap.",
            }),
        )
            .into_response();
    }

    if state.pool.is_none() || !state.config.oidc_login_ready() {
        return (
            StatusCode::SERVICE_UNAVAILABLE,
            Json(AuthError {
                code: "OIDC_NOT_READY",
                message: "Login sekolah belum dikonfigurasi lengkap.",
            }),
        )
            .into_response();
    }

    let Some(pool) = state.pool.as_ref() else {
        unreachable!("pool was checked above");
    };
    let state_value = query.state.as_deref().unwrap_or_default();
    let state_row = sqlx::query_as::<_, OidcStateRow>(
        "SELECT nonce_hash, nonce_encrypted, pkce_verifier_encrypted, return_to FROM cbt_oidc_states WHERE state_hash = $1 AND consumed_at IS NULL AND expires_at > now()",
    )
    .bind(hash_value(state_value))
    .fetch_optional(pool)
    .await;

    let Ok(Some(state_row)) = state_row else {
        return (
            StatusCode::UNAUTHORIZED,
            Json(AuthError {
                code: "OIDC_STATE_INVALID",
                message: "Sesi login sudah kedaluwarsa atau tidak valid.",
            }),
        )
            .into_response();
    };

    let Some(session_secret) = state.config.session_secret.as_deref() else {
        unreachable!("session secret was checked above");
    };
    let Ok(nonce) = decrypt_secret(&state_row.nonce_encrypted, session_secret) else {
        return oidc_failure("OIDC_STATE_INVALID", "Sesi login tidak dapat diverifikasi.");
    };
    let Ok(verifier) = decrypt_secret(&state_row.pkce_verifier_encrypted, session_secret) else {
        return oidc_failure("OIDC_STATE_INVALID", "Sesi login tidak dapat diverifikasi.");
    };
    if hash_value(&nonce) != state_row.nonce_hash {
        return oidc_failure("OIDC_STATE_INVALID", "Sesi login tidak dapat diverifikasi.");
    }
    let consumed = sqlx::query(
        "UPDATE cbt_oidc_states SET consumed_at = now() WHERE state_hash = $1 AND consumed_at IS NULL AND expires_at > now()",
    )
    .bind(hash_value(state_value))
    .execute(pool)
    .await;
    if !matches!(consumed, Ok(result) if result.rows_affected() == 1) {
        return oidc_failure("OIDC_STATE_REPLAYED", "Sesi login sudah digunakan.");
    }

    let Ok(issuer) = IssuerUrl::new(
        state
            .config
            .oidc_issuer
            .as_deref()
            .unwrap_or_default()
            .to_owned(),
    ) else {
        return oidc_failure(
            "OIDC_CONFIG_INVALID",
            "Konfigurasi penyedia login tidak valid.",
        );
    };
    let Ok(http_client) = reqwest::ClientBuilder::new()
        .redirect(reqwest::redirect::Policy::none())
        .timeout(std::time::Duration::from_secs(10))
        .build()
    else {
        return oidc_failure(
            "OIDC_HTTP_UNAVAILABLE",
            "Penyedia login tidak dapat dihubungi.",
        );
    };
    let Ok(provider_metadata) = CoreProviderMetadata::discover_async(issuer, &http_client).await
    else {
        return oidc_failure(
            "OIDC_DISCOVERY_FAILED",
            "Penyedia login tidak dapat diverifikasi.",
        );
    };
    let Some(client_id) = state.config.oidc_client_id.as_deref() else {
        unreachable!("client id was checked above");
    };
    let client_secret = state
        .config
        .oidc_client_secret
        .as_deref()
        .map(|secret| ClientSecret::new(secret.to_owned()));
    let Ok(redirect_uri) = RedirectUrl::new(
        state
            .config
            .oidc_redirect_uri
            .as_deref()
            .unwrap_or_default()
            .to_owned(),
    ) else {
        return oidc_failure(
            "OIDC_CONFIG_INVALID",
            "Konfigurasi redirect login tidak valid.",
        );
    };
    let client = CoreClient::from_provider_metadata(
        provider_metadata,
        ClientId::new(client_id.to_owned()),
        client_secret,
    )
    .set_redirect_uri(redirect_uri);
    let Ok(token_request) = client.exchange_code(AuthorizationCode::new(
        query.code.as_deref().unwrap_or_default().to_owned(),
    )) else {
        return oidc_failure(
            "OIDC_TOKEN_ENDPOINT_MISSING",
            "Konfigurasi token provider tidak lengkap.",
        );
    };
    let token_request = token_request.set_pkce_verifier(PkceCodeVerifier::new(verifier));
    let Ok(token_response) = token_request.request_async(&http_client).await else {
        return oidc_failure(
            "OIDC_TOKEN_EXCHANGE_FAILED",
            "Login sekolah tidak dapat diselesaikan.",
        );
    };
    let Some(id_token) = token_response.id_token() else {
        return oidc_failure(
            "OIDC_ID_TOKEN_MISSING",
            "Penyedia login tidak mengirim identitas.",
        );
    };
    let nonce = Nonce::new(nonce);
    let id_token_verifier = client.id_token_verifier();
    let Ok(claims) = id_token.claims(&id_token_verifier, &nonce) else {
        return oidc_failure(
            "OIDC_ID_TOKEN_INVALID",
            "Identitas login tidak dapat diverifikasi.",
        );
    };
    if let Some(expected_hash) = claims.access_token_hash() {
        let Ok(signing_alg) = id_token.signing_alg() else {
            return oidc_failure(
                "OIDC_ACCESS_TOKEN_INVALID",
                "Token login tidak dapat diverifikasi.",
            );
        };
        let Ok(signing_key) = id_token.signing_key(&id_token_verifier) else {
            return oidc_failure(
                "OIDC_ACCESS_TOKEN_INVALID",
                "Token login tidak dapat diverifikasi.",
            );
        };
        let Ok(actual_hash) =
            AccessTokenHash::from_token(token_response.access_token(), signing_alg, signing_key)
        else {
            return oidc_failure(
                "OIDC_ACCESS_TOKEN_INVALID",
                "Token login tidak dapat diverifikasi.",
            );
        };
        if actual_hash != *expected_hash {
            return oidc_failure(
                "OIDC_ACCESS_TOKEN_INVALID",
                "Token login tidak dapat diverifikasi.",
            );
        }
    }
    let subject = claims.subject().as_str().to_owned();
    let provider = state.config.oidc_issuer.as_deref().unwrap_or_default();
    let identity = sqlx::query_as::<_, IdentityRow>(
        "SELECT u.school_id, u.external_id AS user_external_id, u.role FROM cbt_identity_mappings m JOIN cbt_users u ON u.school_id = m.school_id AND u.external_id = m.user_external_id WHERE m.school_id = u.school_id AND m.provider = $1 AND m.provider_subject = $2 AND m.active = true AND u.active = true",
    )
    .bind(provider)
    .bind(subject)
    .fetch_optional(pool)
    .await;
    let Ok(Some(identity)) = identity else {
        return oidc_failure(
            "IDENTITY_NOT_MAPPED",
            "Akun sekolah belum memiliki akses CBT.",
        );
    };

    let session_token = Uuid::new_v4().to_string() + &Uuid::new_v4().to_string();
    let insert_session = sqlx::query(
        "INSERT INTO cbt_auth_sessions (school_id, user_external_id, role, token_hash, expires_at) VALUES ($1, $2, $3, $4, now() + ($5::text || ' minutes')::interval)",
    )
    .bind(identity.school_id)
    .bind(identity.user_external_id)
    .bind(identity.role)
    .bind(hash_value(&session_token))
    .bind(state.config.session_ttl_minutes)
    .execute(pool)
    .await;
    if insert_session.is_err() {
        return oidc_failure("SESSION_CREATE_FAILED", "Sesi CBT tidak dapat dibuat.");
    }

    let mut response = Redirect::temporary(&state_row.return_to).into_response();
    let cookie = format!(
        "{SESSION_COOKIE}={session_token}; Path=/; Max-Age={}; HttpOnly; Secure; SameSite=Lax",
        state.config.session_ttl_minutes * 60
    );
    if let Ok(value) = HeaderValue::from_str(&cookie) {
        response
            .headers_mut()
            .insert(axum::http::header::SET_COOKIE, value);
    }
    response
}

fn oidc_failure(code: &'static str, message: &'static str) -> axum::response::Response {
    (StatusCode::UNAUTHORIZED, Json(AuthError { code, message })).into_response()
}

pub async fn logout(
    State(state): State<AppState>,
    session: Result<AuthSession, StatusCode>,
) -> impl IntoResponse {
    if let (Some(pool), Ok(session)) = (state.pool.as_ref(), session) {
        let _ = sqlx::query("UPDATE cbt_auth_sessions SET revoked_at = now() WHERE id = $1")
            .bind(session.id)
            .execute(pool)
            .await;
    }

    let mut response = StatusCode::NO_CONTENT.into_response();
    response.headers_mut().insert(
        axum::http::header::SET_COOKIE,
        HeaderValue::from_static("cbt_session=; Path=/; Max-Age=0; HttpOnly; Secure; SameSite=Lax"),
    );
    response
}

pub async fn me(session: Result<AuthSession, StatusCode>) -> impl IntoResponse {
    match session {
        Ok(session) => {
            if require_role(
                &session,
                &[
                    "student",
                    "teacher",
                    "proctor",
                    "committee",
                    "coordinator",
                    "admin",
                ],
            )
            .is_err()
            {
                return StatusCode::FORBIDDEN.into_response();
            }
            Json(serde_json::json!({
                "id": session.user_external_id,
                "school_id": session.school_id,
                "role": session.role,
            }))
            .into_response()
        }
        Err(status) => status.into_response(),
    }
}

pub fn require_role(session: &AuthSession, allowed_roles: &[&str]) -> Result<(), StatusCode> {
    if allowed_roles.iter().any(|role| *role == session.role) {
        Ok(())
    } else {
        Err(StatusCode::FORBIDDEN)
    }
}

impl FromRequestParts<AppState> for AuthSession
where
    AppState: Send + Sync,
{
    type Rejection = StatusCode;

    async fn from_request_parts(
        parts: &mut Parts,
        state: &AppState,
    ) -> Result<Self, Self::Rejection> {
        let token = parts
            .headers
            .get(axum::http::header::COOKIE)
            .and_then(|header| header.to_str().ok())
            .and_then(cookie_value)
            .ok_or(StatusCode::UNAUTHORIZED)?;
        let Some(pool) = state.pool.as_ref() else {
            return Err(StatusCode::UNAUTHORIZED);
        };

        sqlx::query_as::<_, AuthSession>(
            "SELECT id, school_id, user_external_id, role FROM cbt_auth_sessions WHERE token_hash = $1 AND revoked_at IS NULL AND expires_at > now()",
        )
        .bind(hash_value(token))
        .fetch_optional(pool)
        .await
        .map_err(|_| StatusCode::SERVICE_UNAVAILABLE)?
        .ok_or(StatusCode::UNAUTHORIZED)
    }
}

fn hash_value(value: &str) -> String {
    let mut hasher = Sha256::new();
    hasher.update(value.as_bytes());
    URL_SAFE_NO_PAD.encode(hasher.finalize())
}

fn code_challenge(verifier: &str) -> String {
    let mut hasher = Sha256::new();
    hasher.update(verifier.as_bytes());
    URL_SAFE_NO_PAD.encode(hasher.finalize())
}

fn encrypt_secret(value: &str, secret: &str) -> Result<String, ()> {
    let key_bytes = Sha256::digest(secret.as_bytes());
    let cipher = ChaCha20Poly1305::new(Key::from_slice(&key_bytes));
    let nonce_uuid = Uuid::new_v4();
    let nonce = CryptoNonce::from_slice(&nonce_uuid.as_bytes()[..12]);
    let ciphertext = cipher.encrypt(nonce, value.as_bytes()).map_err(|_| ())?;
    let mut payload = nonce_uuid.as_bytes()[..12].to_vec();
    payload.extend(ciphertext);
    Ok(URL_SAFE_NO_PAD.encode(payload))
}

fn decrypt_secret(value: &str, secret: &str) -> Result<String, ()> {
    let payload = URL_SAFE_NO_PAD.decode(value).map_err(|_| ())?;
    if payload.len() <= 12 {
        return Err(());
    }
    let (nonce_bytes, ciphertext) = payload.split_at(12);
    let key_bytes = Sha256::digest(secret.as_bytes());
    let cipher = ChaCha20Poly1305::new(Key::from_slice(&key_bytes));
    let plaintext = cipher
        .decrypt(CryptoNonce::from_slice(nonce_bytes), ciphertext)
        .map_err(|_| ())?;
    String::from_utf8(plaintext).map_err(|_| ())
}

fn cookie_value(header: &str) -> Option<&str> {
    header.split(';').find_map(|part| {
        let (name, value) = part.trim().split_once('=')?;
        (name == SESSION_COOKIE && !value.is_empty()).then_some(value)
    })
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn be_cbt_03_pkce_challenge_is_deterministic_and_secret_is_encrypted() {
        let verifier = "verifier-for-test";
        assert_eq!(code_challenge(verifier), code_challenge(verifier));
        let encrypted = encrypt_secret(verifier, "test-secret").unwrap();
        assert_ne!(encrypted, verifier);
        assert!(encrypted.len() > 16);
    }

    #[test]
    fn be_cbt_03_role_guard_denies_roles_outside_scope() {
        let session = AuthSession {
            id: Uuid::new_v4(),
            school_id: Uuid::new_v4(),
            user_external_id: Uuid::new_v4(),
            role: "student".to_owned(),
        };

        assert!(require_role(&session, &["student"]).is_ok());
        assert_eq!(
            require_role(&session, &["proctor"]).unwrap_err(),
            StatusCode::FORBIDDEN
        );
    }
}
