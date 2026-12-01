use axum::{routing::get, Json, Router};
use serde_json::{json, Value};
use tower_http::services::ServeDir;

mod chat;
mod content;
mod db;
mod translate;

async fn health() -> Json<Value> {
    Json(json!({"status": "ok"}))
}

#[tokio::main]
async fn main() {
    // Static files (index.html, app.js, style.css, js/) are served as a
    // fallback so the API routes above keep precedence. ServeDir serves
    // static/index.html for GET /.
    // Chat state: SQLite store (data/app.db, or CHAT_DB override)
    // plus the broadcast channel for the single couple's room.
    let chat_state = chat::ChatState::new(db::init());

    let app = Router::new()
        .route("/health", get(health))
        .merge(content::routes())
        .merge(translate::routes())
        .merge(chat::routes(chat_state))
        .fallback_service(ServeDir::new("static"));

    let listener = tokio::net::TcpListener::bind("0.0.0.0:8080")
        .await
        .expect("failed to bind 0.0.0.0:8080");

    axum::serve(listener, app).await.expect("server failed");
}
