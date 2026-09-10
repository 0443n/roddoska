use axum::{
    Json,
    extract::{Path, State},
    http::StatusCode,
};
use serde::{Deserialize, Deserializer};
use uuid::Uuid;

use crate::{
    AppState,
    error::AppError,
    models::{Board, Label, Project, ProjectDto, ProjectRow, Status, Task},
};

/// Cards are ordered by a sparse float so a move only rewrites one row.
const POSITION_STEP: f64 = 1024.0;
/// Repeated halving eventually exhausts f64 precision; renumber before it does.
const MIN_GAP: f64 = 0.001;

/// Keeps unknown `/api/...` paths from falling through to the SPA's index.html.
pub async fn not_found() -> AppError {
    AppError::NotFound
}

fn trimmed(value: &str, max: usize, field: &str) -> Result<String, AppError> {
    let value = trimmed_or_empty(value, max, field)?;
    if value.is_empty() {
        return Err(AppError::BadRequest(format!("{field} must not be empty")));
    }
    Ok(value)
}

/// Same length check, but for the fields where blank is a legitimate value.
fn trimmed_or_empty(value: &str, max: usize, field: &str) -> Result<String, AppError> {
    let value = value.trim();
    if value.chars().count() > max {
        return Err(AppError::BadRequest(format!(
            "{field} is too long (max {max} characters)"
        )));
    }
    Ok(value.to_string())
}

/// Distinguishes "field absent" from "field explicitly null" in a PATCH body.
fn present<'de, D, T>(deserializer: D) -> Result<Option<Option<T>>, D::Error>
where
    D: Deserializer<'de>,
    T: Deserialize<'de>,
{
    Option::<T>::deserialize(deserializer).map(Some)
}

// ---------------------------------------------------------------- projects

pub async fn list_projects(State(state): State<AppState>) -> Result<Json<Vec<ProjectDto>>, AppError> {
    let rows: Vec<ProjectRow> = sqlx::query_as(
        r#"
        select p.id, p.name, p.description, p.position, p.created_at,
               count(t.id) filter (where t.status = 'backlog') as backlog,
               count(t.id) filter (where t.status = 'todo')    as todo,
               count(t.id) filter (where t.status = 'doing')   as doing,
               count(t.id) filter (where t.status = 'done')    as done
        from projects p
        left join tasks t on t.project_id = p.id
        group by p.id
        order by p.position, p.created_at
        "#,
    )
    .fetch_all(&state.db)
    .await?;

    Ok(Json(rows.into_iter().map(Into::into).collect()))
}

#[derive(Deserialize)]
pub struct NewProject {
    pub name: String,
    #[serde(default)]
    pub description: String,
}

pub async fn create_project(
    State(state): State<AppState>,
    Json(body): Json<NewProject>,
) -> Result<(StatusCode, Json<ProjectDto>), AppError> {
    // The zero counts are spelled out so this response has the same shape as
    // the one from `list_projects` - the client keeps whichever it received.
    let row: ProjectRow = sqlx::query_as(
        "insert into projects (name, description, position)
         values ($1, $2, (select coalesce(max(position), 0) + $3 from projects))
         returning id, name, description, position, created_at,
                   0::bigint as backlog, 0::bigint as todo,
                   0::bigint as doing,   0::bigint as done",
    )
    .bind(trimmed(&body.name, 120, "name")?)
    .bind(trimmed_or_empty(&body.description, 2000, "description")?)
    .bind(POSITION_STEP)
    .fetch_one(&state.db)
    .await?;

    Ok((StatusCode::CREATED, Json(row.into())))
}

pub async fn get_board(
    State(state): State<AppState>,
    Path(id): Path<Uuid>,
) -> Result<Json<Board>, AppError> {
    let project: Project = sqlx::query_as(
        "select id, name, description, position, created_at from projects where id = $1",
    )
    .bind(id)
    .fetch_optional(&state.db)
    .await?
    .ok_or(AppError::NotFound)?;

    let tasks: Vec<Task> =
        sqlx::query_as("select * from tasks where project_id = $1 order by position, created_at")
            .bind(id)
            .fetch_all(&state.db)
            .await?;

    Ok(Json(Board { project, tasks }))
}

#[derive(Deserialize)]
pub struct ProjectPatch {
    #[serde(default)]
    pub name: Option<String>,
    #[serde(default)]
    pub description: Option<String>,
}

pub async fn update_project(
    State(state): State<AppState>,
    Path(id): Path<Uuid>,
    Json(body): Json<ProjectPatch>,
) -> Result<Json<ProjectDto>, AppError> {
    let name = body
        .name
        .as_deref()
        .map(|n| trimmed(n, 120, "name"))
        .transpose()?;
    let description = body
        .description
        .as_deref()
        .map(|d| trimmed_or_empty(d, 2000, "description"))
        .transpose()?;

    sqlx::query_as::<_, ProjectRow>(
        "with updated as (
             update projects
             set name        = coalesce($2, name),
                 description = coalesce($3, description)
             where id = $1
             returning id, name, description, position, created_at
         )
         select u.id, u.name, u.description, u.position, u.created_at,
                count(t.id) filter (where t.status = 'backlog') as backlog,
                count(t.id) filter (where t.status = 'todo')    as todo,
                count(t.id) filter (where t.status = 'doing')   as doing,
                count(t.id) filter (where t.status = 'done')    as done
         from updated u
         left join tasks t on t.project_id = u.id
         group by u.id, u.name, u.description, u.position, u.created_at",
    )
    .bind(id)
    .bind(name)
    .bind(description)
    .fetch_optional(&state.db)
    .await?
    .map(|row| Json(row.into()))
    .ok_or(AppError::NotFound)
}

pub async fn delete_project(
    State(state): State<AppState>,
    Path(id): Path<Uuid>,
) -> Result<StatusCode, AppError> {
    let result = sqlx::query("delete from projects where id = $1")
        .bind(id)
        .execute(&state.db)
        .await?;

    if result.rows_affected() == 0 {
        return Err(AppError::NotFound);
    }
    Ok(StatusCode::NO_CONTENT)
}

// ------------------------------------------------------------------- tasks

#[derive(Deserialize)]
pub struct NewTask {
    pub title: String,
    #[serde(default)]
    pub description: String,
    #[serde(default)]
    pub label: Option<Label>,
    #[serde(default)]
    pub status: Option<Status>,
}

pub async fn create_task(
    State(state): State<AppState>,
    Path(project_id): Path<Uuid>,
    Json(body): Json<NewTask>,
) -> Result<(StatusCode, Json<Task>), AppError> {
    let exists: Option<(Uuid,)> = sqlx::query_as("select id from projects where id = $1")
        .bind(project_id)
        .fetch_optional(&state.db)
        .await?;
    if exists.is_none() {
        return Err(AppError::NotFound);
    }

    let status = body.status.unwrap_or(Status::Backlog).as_str();

    // New cards land at the bottom of their column.
    let task: Task = sqlx::query_as(
        "insert into tasks (project_id, title, description, label, status, position)
         select $1, $2, $3, $4, $5, coalesce(max(position), 0) + $6
         from tasks where project_id = $1 and status = $5
         returning *",
    )
    .bind(project_id)
    .bind(trimmed(&body.title, 200, "title")?)
    .bind(trimmed_or_empty(&body.description, 20000, "description")?)
    .bind(body.label.map(Label::as_str))
    .bind(status)
    .bind(POSITION_STEP)
    .fetch_one(&state.db)
    .await?;

    Ok((StatusCode::CREATED, Json(task)))
}

#[derive(Deserialize)]
pub struct TaskPatch {
    #[serde(default)]
    pub title: Option<String>,
    #[serde(default)]
    pub description: Option<String>,
    #[serde(default, deserialize_with = "present")]
    pub label: Option<Option<Label>>,
}

pub async fn update_task(
    State(state): State<AppState>,
    Path(id): Path<Uuid>,
    Json(body): Json<TaskPatch>,
) -> Result<Json<Task>, AppError> {
    let title = body
        .title
        .as_deref()
        .map(|t| trimmed(t, 200, "title"))
        .transpose()?;
    let description = body
        .description
        .as_deref()
        .map(|d| trimmed_or_empty(d, 20000, "description"))
        .transpose()?;

    sqlx::query_as(
        "update tasks set
             title       = coalesce($2, title),
             description = coalesce($3, description),
             label       = case when $4 then $5 else label end,
             updated_at  = now()
         where id = $1
         returning *",
    )
    .bind(id)
    .bind(title)
    .bind(description)
    .bind(body.label.is_some())
    .bind(body.label.flatten().map(Label::as_str))
    .fetch_optional(&state.db)
    .await?
    .map(Json)
    .ok_or(AppError::NotFound)
}

#[derive(Deserialize)]
pub struct MoveTask {
    pub status: Status,
    /// Target slot within the destination column, clamped to its length.
    pub index: i64,
}

pub async fn move_task(
    State(state): State<AppState>,
    Path(id): Path<Uuid>,
    Json(body): Json<MoveTask>,
) -> Result<Json<Task>, AppError> {
    let mut attempts = 0;
    loop {
        match try_move_task(&state, id, &body).await {
            Ok(task) => return Ok(Json(task)),
            Err(AppError::Db(ref e))
                if e.as_database_error().and_then(|d| d.code()).as_deref() == Some("40P01") =>
            {
                attempts += 1;
                if attempts >= 3 {
                    return Err(AppError::Conflict(
                        "concurrent move conflict, please retry".to_string(),
                    ));
                }
                tokio::time::sleep(std::time::Duration::from_millis(50 * attempts)).await;
            }
            Err(e) => return Err(e),
        }
    }
}

async fn try_move_task(state: &AppState, id: Uuid, body: &MoveTask) -> Result<Task, AppError> {
    let status = body.status.as_str();
    let mut tx = state.db.begin().await?;

    let (project_id,): (Uuid,) =
        sqlx::query_as("select project_id from tasks where id = $1")
            .bind(id)
            .fetch_optional(&mut *tx)
            .await?
            .ok_or(AppError::NotFound)?;

    sqlx::query("select id from projects where id = $1 for update")
        .bind(project_id)
        .fetch_optional(&mut *tx)
        .await?
        .ok_or(AppError::NotFound)?;

    // Siblings already sitting in the destination column, this card excluded.
    let siblings: Vec<(Uuid, f64)> = sqlx::query_as(
        "select id, position from tasks
         where project_id = $1 and status = $2 and id <> $3
         order by position, created_at
         for update",
    )
    .bind(project_id)
    .bind(status)
    .bind(id)
    .fetch_all(&mut *tx)
    .await?;

    let index = body.index.clamp(0, siblings.len() as i64) as usize;
    let before = index.checked_sub(1).and_then(|i| siblings.get(i));
    let after = siblings.get(index);

    let position = match (before, after) {
        (None, None) => POSITION_STEP,
        (None, Some((_, next))) => next - POSITION_STEP,
        (Some((_, previous)), None) => previous + POSITION_STEP,
        (Some((_, previous)), Some((_, next))) if next - previous >= MIN_GAP => {
            (previous + next) / 2.0
        }
        // Out of room between neighbours: spread the whole column back out.
        (Some(_), Some(_)) => {
            for (slot, (sibling, _)) in siblings.iter().enumerate() {
                let shifted = (slot + if slot >= index { 2 } else { 1 }) as f64 * POSITION_STEP;
                sqlx::query("update tasks set position = $2 where id = $1")
                    .bind(sibling)
                    .bind(shifted)
                    .execute(&mut *tx)
                    .await?;
            }
            (index + 1) as f64 * POSITION_STEP
        }
    };

    let task: Task = sqlx::query_as(
        "update tasks set status = $2, position = $3, updated_at = now()
         where id = $1
         returning *",
    )
    .bind(id)
    .bind(status)
    .bind(position)
    .fetch_one(&mut *tx)
    .await?;

    tx.commit().await?;
    Ok(task)
}

pub async fn delete_task(
    State(state): State<AppState>,
    Path(id): Path<Uuid>,
) -> Result<StatusCode, AppError> {
    let result = sqlx::query("delete from tasks where id = $1")
        .bind(id)
        .execute(&state.db)
        .await?;

    if result.rows_affected() == 0 {
        return Err(AppError::NotFound);
    }
    Ok(StatusCode::NO_CONTENT)
}
