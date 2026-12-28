mod auth;
mod config;
mod db;
mod exam;
mod grading;
mod http;
mod integration;
mod proctor;
mod question_bank;
mod session;

use std::net::SocketAddr;

use config::Config;
use tracing_subscriber::{layer::SubscriberExt, util::SubscriberInitExt, EnvFilter};

#[tokio::main]
async fn main() -> Result<(), Box<dyn std::error::Error>> {
    let config = Config::from_env();
    init_tracing(&config.app_env);

    let pool = db::connect(&config).await?;

    let address: SocketAddr = config.bind_addr.parse()?;
    let listener = tokio::net::TcpListener::bind(address).await?;
    tracing::info!(address = %address, environment = %config.app_env, "CBT API listening");

    axum::serve(listener, http::router(config, pool)).await?;
    Ok(())
}

fn init_tracing(environment: &str) {
    let default_filter = if environment == "production" {
        "info,sistlabum_cbt_api=info"
    } else {
        "info,sistlabum_cbt_api=debug"
    };

    tracing_subscriber::registry()
        .with(EnvFilter::try_from_default_env().unwrap_or_else(|_| EnvFilter::new(default_filter)))
        .with(
            tracing_subscriber::fmt::layer()
                .json()
                .with_current_span(true),
        )
        .init();
}
