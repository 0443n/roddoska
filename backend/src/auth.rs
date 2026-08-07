use std::time::{Duration, SystemTime, UNIX_EPOCH};

use axum::{
    Json,
    extract::{Request, State},
    http::{HeaderMap, StatusCode, header},
    middleware::Next,
    response::{IntoResponse, Response},
};
use base64::{Engine, engine::general_purpose::URL_SAFE_NO_PAD};
use hmac::{Hmac, Mac};
use serde::{Deserialize, Serialize};
use sha2::{Digest, Sha256};
use subtle::ConstantTimeEq;

use crate::{AppState, error::AppError};

const COOKIE_NAME: &str = "rodd_session";

/// Single shared password, HMAC-signed stateless session cookies.
///
/// There is no session table: a cookie is `<expiry>.<hmac(expiry)>`, and the
/// signing key is derived from both the persisted server secret and the
/// password, so changing `RODD_PASSWORD` logs everyone out.
pub struct Auth {
    key: [u8; 32],
    password_digest: [u8; 32],
    max_age: i64,
    secure: bool,
}

fn now() -> i64 {
    SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .unwrap_or_default()
        .as_secs() as i64
}

impl Auth {
    pub fn new(secret: &[u8], password: &str, session_days: i64, secure: bool) -> Self {
        let password_digest: [u8; 32] = Sha256::digest(password.as_bytes()).into();

        let mut hasher = Sha256::new();
        hasher.update(secret);
        hasher.update(password_digest);

        Self {
            key: hasher.finalize().into(),
            password_digest,
            max_age: session_days.clamp(1, 3650) * 86_400,
            secure,
        }
    }

    pub fn verify_password(&self, candidate: &str) -> bool {
        let digest: [u8; 32] = Sha256::digest(candidate.as_bytes()).into();
        digest.ct_eq(&self.password_digest).into()
    }

    fn sign(&self, expires_at: i64) -> String {
        let mut mac =
            Hmac::<Sha256>::new_from_slice(&self.key).expect("HMAC accepts keys of any length");
        mac.update(expires_at.to_string().as_bytes());
        let tag = URL_SAFE_NO_PAD.encode(mac.finalize().into_bytes());
        format!("{expires_at}.{tag}")
    }

    fn verify_token(&self, token: &str) -> bool {
        let Some((expires_at, _)) = token.split_once('.') else {
            return false;
        };
        let Ok(expires_at) = expires_at.parse::<i64>() else {
            return false;
        };
        if expires_at <= now() {
            return false;
        }
        // Recomputing the whole token and comparing in constant time also
        // covers a tampered expiry, since the expiry is the signed message.
        self.sign(expires_at).as_bytes().ct_eq(token.as_bytes()).into()
    }

    fn session_cookie(&self) -> String {
        let flag = if self.secure { "; Secure" } else { "" };
        format!(
            "{COOKIE_NAME}={}; Path=/; HttpOnly; SameSite=Lax; Max-Age={}{flag}",
            self.sign(now() + self.max_age),
            self.max_age
        )
    }

    fn cleared_cookie(&self) -> String {
        let flag = if self.secure { "; Secure" } else { "" };
        format!("{COOKIE_NAME}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0{flag}")
    }
}

fn token_from(headers: &HeaderMap) -> Option<&str> {
    headers
        .get(header::COOKIE)?
        .to_str()
        .ok()?
        .split(';')
        .filter_map(|pair| pair.trim().split_once('='))
        .find(|(name, _)| *name == COOKIE_NAME)
        .map(|(_, value)| value)
}

fn is_authenticated(state: &AppState, headers: &HeaderMap) -> bool {
    token_from(headers).is_some_and(|t| state.auth.verify_token(t))
}

#[derive(Deserialize)]
pub struct LoginRequest {
    pub password: String,
}

#[derive(Serialize)]
pub struct SessionInfo {
    pub authenticated: bool,
}

pub async fn login(
    State(state): State<AppState>,
    Json(body): Json<LoginRequest>,
) -> Result<Response, AppError> {
    if !state.auth.verify_password(&body.password) {
        // Crude but effective brake on password guessing over the network.
        tokio::time::sleep(Duration::from_millis(400)).await;
        return Err(AppError::Unauthorized);
    }

    Ok((
        [(header::SET_COOKIE, state.auth.session_cookie())],
        Json(SessionInfo {
            authenticated: true,
        }),
    )
        .into_response())
}

pub async fn logout(State(state): State<AppState>) -> Response {
    (
        [(header::SET_COOKIE, state.auth.cleared_cookie())],
        Json(SessionInfo {
            authenticated: false,
        }),
    )
        .into_response()
}

pub async fn me(State(state): State<AppState>, headers: HeaderMap) -> Json<SessionInfo> {
    Json(SessionInfo {
        authenticated: is_authenticated(&state, &headers),
    })
}

pub async fn require_auth(
    State(state): State<AppState>,
    request: Request,
    next: Next,
) -> Result<Response, StatusCode> {
    if is_authenticated(&state, request.headers()) {
        Ok(next.run(request).await)
    } else {
        Err(StatusCode::UNAUTHORIZED)
    }
}
