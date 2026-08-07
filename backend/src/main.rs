mod api;
mod auth;
mod config;
mod error;
mod models;

use std::{
    sync::Arc,
    time::{Duration, Instant},
};

use axum::{
    Router,
    middleware::from_fn_with_state,
    routing::{get, patch, post},
};
use sqlx::{
    PgPool,
    postgres::{PgConnectOptions, PgPoolOptions},
};
use tokio::{net::TcpListener, signal};
use tower_http::{
    compression::CompressionLayer,
    services::{ServeDir, ServeFile},
    trace::TraceLayer,
};
use uuid::Uuid;

use crate::{auth::Auth, config::Config};

#[derive(Clone)]
pub struct AppState {
    pub db: PgPool,
    pub auth: Arc<Auth>,
}

#[tokio::main]
async fn main() {
    tracing_subscriber::fmt()
        .with_env_filter(
            tracing_subscriber::EnvFilter::try_from_default_env()
                .unwrap_or_else(|_| "roddoska=info,tower_http=warn".into()),
        )
        .init();

    if let Err(message) = run().await {
        tracing::error!("{message}");
        std::process::exit(1);
    }
}

async fn run() -> Result<(), String> {
    let config = Config::from_env()?;

    // Spelled out rather than assembled into a URL: sqlx rejects an empty host
    // in `postgres://user@/db`, and with no user in the URL at all it falls
    // back to the OS account name, which is "anonymous" inside the container.
    let connect_options = match &config.database_url {
        Some(url) => url
            .parse::<PgConnectOptions>()
            .map_err(|e| format!("DATABASE_URL is not a valid connection string: {e}"))?,
        None => PgConnectOptions::new()
            .socket("/var/run/postgresql")
            .username("postgres")
            .database("roddoska"),
    };

    let db = connect(connect_options).await?;
    sqlx::migrate!("./migrations")
        .run(&db)
        .await
        .map_err(|e| format!("migrations failed: {e}"))?;

    let secret = session_secret(&db)
        .await
        .map_err(|e| format!("could not load the session secret: {e}"))?;

    let state = AppState {
        db,
        auth: Arc::new(Auth::new(
            &secret,
            &config.password,
            config.session_days,
            config.secure_cookie,
        )),
    };

    let protected = Router::new()
        .route("/projects", get(api::list_projects).post(api::create_project))
        .route(
            "/projects/{id}",
            get(api::get_board)
                .patch(api::update_project)
                .delete(api::delete_project),
        )
        .route("/projects/{id}/tasks", post(api::create_task))
        .route("/tasks/{id}", patch(api::update_task).delete(api::delete_task))
        .route("/tasks/{id}/move", post(api::move_task))
        .route_layer(from_fn_with_state(state.clone(), auth::require_auth));

    let public = Router::new()
        .route("/auth/login", post(auth::login))
        .route("/auth/logout", post(auth::logout))
        .route("/auth/me", get(auth::me));

    // Unknown paths fall back to index.html so client-side routes deep-link.
    let files = ServeDir::new(&config.static_dir)
        .fallback(ServeFile::new(config.static_dir.join("index.html")));

    let app = Router::new()
        .nest("/api", protected.merge(public).fallback(api::not_found))
        .fallback_service(files)
        .layer(CompressionLayer::new())
        .layer(TraceLayer::new_for_http())
        .with_state(state);

    let listener = TcpListener::bind(config.bind)
        .await
        .map_err(|e| format!("could not bind {}: {e}", config.bind))?;

    tracing::info!("roddoska listening on http://{}", config.bind);

    axum::serve(listener, app)
        .with_graceful_shutdown(shutdown())
        .await
        .map_err(|e| format!("server error: {e}"))
}

/// The bundled Postgres may still be starting up, so give it a grace period.
async fn connect(options: PgConnectOptions) -> Result<PgPool, String> {
    let deadline = Instant::now() + Duration::from_secs(60);
    let mut announced = false;

    loop {
        match PgPoolOptions::new()
            .max_connections(8)
            .acquire_timeout(Duration::from_secs(5))
            .connect_with(options.clone())
            .await
        {
            Ok(pool) => return Ok(pool),
            Err(e) if Instant::now() < deadline => {
                if !announced {
                    tracing::info!("waiting for postgres: {e}");
                    announced = true;
                }
                tokio::time::sleep(Duration::from_millis(500)).await;
            }
            Err(e) => return Err(format!("could not connect to postgres: {e}")),
        }
    }
}

/// Generated once on first boot and persisted, so sessions survive restarts.
async fn session_secret(db: &PgPool) -> Result<Vec<u8>, sqlx::Error> {
    let generated = format!("{}{}", Uuid::new_v4().simple(), Uuid::new_v4().simple());

    // `do update` rather than `do nothing`, because only the former returns
    // the pre-existing row.
    sqlx::query_scalar::<_, String>(
        "insert into app_meta (key, value) values ('session_secret', $1)
         on conflict (key) do update set value = app_meta.value
         returning value",
    )
    .bind(generated)
    .fetch_one(db)
    .await
    .map(String::into_bytes)
}

async fn shutdown() {
    let interrupt = async {
        let _ = signal::ctrl_c().await;
    };

    let terminate = async {
        match signal::unix::signal(signal::unix::SignalKind::terminate()) {
            Ok(mut stream) => {
                stream.recv().await;
            }
            Err(e) => tracing::warn!("could not listen for SIGTERM: {e}"),
        }
    };

    tokio::select! {
        _ = interrupt => {},
        _ = terminate => {},
    }

    tracing::info!("shutting down");
}
