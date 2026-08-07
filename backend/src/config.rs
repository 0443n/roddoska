use std::{env, net::SocketAddr, path::PathBuf};

/// Everything the server needs, resolved from the environment at startup.
pub struct Config {
    /// `None` selects the bundled Postgres over its unix socket.
    pub database_url: Option<String>,
    pub password: String,
    pub bind: SocketAddr,
    pub static_dir: PathBuf,
    pub session_days: i64,
    pub secure_cookie: bool,
}

impl Config {
    pub fn from_env() -> Result<Self, String> {
        let password = env::var("RODD_PASSWORD").unwrap_or_default();
        if password.is_empty() {
            return Err("RODD_PASSWORD is required and must not be empty".into());
        }

        let database_url = env::var("DATABASE_URL").ok().filter(|u| !u.is_empty());

        let bind = env::var("RODD_BIND")
            .unwrap_or_else(|_| "0.0.0.0:8080".into())
            .parse()
            .map_err(|e| format!("RODD_BIND is not a valid socket address: {e}"))?;

        let session_days = env::var("RODD_SESSION_DAYS")
            .ok()
            .map(|v| v.parse::<i64>())
            .transpose()
            .map_err(|e| format!("RODD_SESSION_DAYS is not a number: {e}"))?
            .unwrap_or(30);

        Ok(Self {
            database_url,
            password,
            bind,
            static_dir: env::var("RODD_STATIC_DIR")
                .unwrap_or_else(|_| "static".into())
                .into(),
            session_days,
            secure_cookie: matches!(
                env::var("RODD_SECURE_COOKIE").as_deref(),
                Ok("1" | "true" | "yes")
            ),
        })
    }
}
