use axum::{
    Json,
    http::StatusCode,
    response::{IntoResponse, Response},
};
use serde_json::json;

#[derive(Debug)]
pub enum AppError {
    NotFound,
    BadRequest(String),
    Unauthorized,
    Conflict(String),
    Db(sqlx::Error),
}

impl From<sqlx::Error> for AppError {
    fn from(e: sqlx::Error) -> Self {
        match e {
            sqlx::Error::RowNotFound => Self::NotFound,
            other => Self::Db(other),
        }
    }
}

impl IntoResponse for AppError {
    fn into_response(self) -> Response {
        let (status, message) = match self {
            Self::NotFound => (StatusCode::NOT_FOUND, "not found".to_string()),
            Self::BadRequest(m) => (StatusCode::BAD_REQUEST, m),
            Self::Unauthorized => (StatusCode::UNAUTHORIZED, "unauthorized".to_string()),
            Self::Conflict(m) => (StatusCode::CONFLICT, m),
            Self::Db(e) => {
                // Constraint violations are the client's fault, everything else is ours.
                if let Some(db) = e.as_database_error()
                    && matches!(db.code().as_deref(), Some("23514" | "23503" | "23505"))
                {
                    let message = match db.code().as_deref() {
                        Some("23503") => "referenced entity does not exist",
                        Some("23505") => "entity already exists",
                        Some("23514") => "invalid data provided",
                        _ => "invalid data provided",
                    };
                    (StatusCode::BAD_REQUEST, message.to_string())
                } else {
                    tracing::error!(error = %e, "database error");
                    (
                        StatusCode::INTERNAL_SERVER_ERROR,
                        "internal error".to_string(),
                    )
                }
            }
        };

        (status, Json(json!({ "error": message }))).into_response()
    }
}
