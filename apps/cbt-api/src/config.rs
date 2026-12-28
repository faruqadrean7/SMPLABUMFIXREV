use std::env;

#[derive(Clone, Debug)]
pub struct Config {
    pub app_name: String,
    pub app_env: String,
    pub bind_addr: String,
    pub api_version: String,
    pub database_url: Option<String>,
    pub database_max_connections: u32,
    pub run_migrations: bool,
    pub oidc_issuer: Option<String>,
    pub oidc_authorization_endpoint: Option<String>,
    pub oidc_client_id: Option<String>,
    pub oidc_redirect_uri: Option<String>,
    pub oidc_client_secret: Option<String>,
    pub session_secret: Option<String>,
    pub session_ttl_minutes: i64,
    pub allowed_origins: Vec<String>,
    pub laravel_base_url: Option<String>,
    pub laravel_service_token: Option<String>,
    pub integration_poll_seconds: u64,
}

impl Config {
    pub fn from_env() -> Self {
        Self {
            app_name: env_string("CBT_APP_NAME", "sistlabum-cbt-api"),
            app_env: env_string("CBT_APP_ENV", "local"),
            bind_addr: env_string("CBT_BIND_ADDR", "127.0.0.1:8090"),
            api_version: env_string("CBT_API_VERSION", "0.1.0"),
            database_url: optional_env("CBT_DATABASE_URL"),
            database_max_connections: env_string("CBT_DATABASE_MAX_CONNECTIONS", "10")
                .parse()
                .unwrap_or(10),
            run_migrations: env_bool("CBT_RUN_MIGRATIONS", false),
            oidc_issuer: optional_env("CBT_OIDC_ISSUER"),
            oidc_authorization_endpoint: optional_env("CBT_OIDC_AUTHORIZATION_ENDPOINT"),
            oidc_client_id: optional_env("CBT_OIDC_CLIENT_ID"),
            oidc_redirect_uri: optional_env("CBT_OIDC_REDIRECT_URI"),
            oidc_client_secret: optional_env("CBT_OIDC_CLIENT_SECRET"),
            session_secret: optional_env("CBT_SESSION_SECRET"),
            session_ttl_minutes: env_string("CBT_SESSION_TTL_MINUTES", "720")
                .parse()
                .unwrap_or(720),
            allowed_origins: env_string("CBT_ALLOWED_ORIGINS", "http://localhost:3000")
                .split(',')
                .map(str::trim)
                .filter(|origin| !origin.is_empty())
                .map(ToOwned::to_owned)
                .collect(),
            laravel_base_url: optional_env("CBT_LARAVEL_BASE_URL"),
            laravel_service_token: optional_env("CBT_LARAVEL_SERVICE_TOKEN"),
            integration_poll_seconds: env_string("CBT_INTEGRATION_POLL_SECONDS", "5")
                .parse()
                .unwrap_or(5)
                .max(1),
        }
    }

    pub fn missing_readiness_config(&self) -> Vec<&'static str> {
        let mut missing = Vec::new();

        if self.database_url.is_none() {
            missing.push("CBT_DATABASE_URL");
        }
        if self.oidc_issuer.is_none() {
            missing.push("CBT_OIDC_ISSUER");
        }

        missing
    }

    pub fn oidc_login_ready(&self) -> bool {
        self.oidc_issuer.is_some()
            && self.oidc_authorization_endpoint.is_some()
            && self.oidc_client_id.is_some()
            && self.oidc_redirect_uri.is_some()
            && self.session_secret.is_some()
    }

    pub fn integration_ready(&self) -> bool {
        self.laravel_base_url.is_some() && self.laravel_service_token.is_some()
    }

    pub fn is_allowed_return_to(&self, return_to: &str) -> bool {
        if return_to.starts_with('/') && !return_to.starts_with("//") {
            return true;
        }

        self.allowed_origins
            .iter()
            .any(|origin| return_to == *origin || return_to.starts_with(&format!("{origin}/")))
    }
}

fn env_string(key: &str, default: &str) -> String {
    env::var(key).unwrap_or_else(|_| default.to_owned())
}

fn optional_env(key: &str) -> Option<String> {
    env::var(key)
        .ok()
        .map(|value| value.trim().to_owned())
        .filter(|value| !value.is_empty())
}

fn env_bool(key: &str, default: bool) -> bool {
    match env::var(key).ok().as_deref() {
        Some("1" | "true" | "TRUE" | "yes" | "YES") => true,
        Some("0" | "false" | "FALSE" | "no" | "NO") => false,
        _ => default,
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn config() -> Config {
        Config {
            app_name: "cbt".to_owned(),
            app_env: "test".to_owned(),
            bind_addr: "127.0.0.1:0".to_owned(),
            api_version: "test".to_owned(),
            database_url: Some("postgres://test".to_owned()),
            database_max_connections: 1,
            run_migrations: false,
            oidc_issuer: Some("https://idp.test".to_owned()),
            oidc_authorization_endpoint: Some("https://idp.test/authorize".to_owned()),
            oidc_client_id: Some("cbt".to_owned()),
            oidc_redirect_uri: Some("http://localhost:8090/auth/callback".to_owned()),
            oidc_client_secret: None,
            session_secret: Some("secret".to_owned()),
            session_ttl_minutes: 720,
            allowed_origins: vec!["http://localhost:3000".to_owned()],
            laravel_base_url: None,
            laravel_service_token: None,
            integration_poll_seconds: 5,
        }
    }

    #[test]
    fn be_cbt_03_return_to_rejects_open_redirect() {
        let config = config();

        assert!(config.is_allowed_return_to("/siswa/ujian"));
        assert!(config.is_allowed_return_to("http://localhost:3000/cbt"));
        assert!(!config.is_allowed_return_to("//attacker.example"));
        assert!(!config.is_allowed_return_to("https://attacker.example/callback"));
        assert!(config.oidc_login_ready());
        assert!(!config.integration_ready());
    }
}
