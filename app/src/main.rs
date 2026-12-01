use axum::{routing::get, Json, Router};
use serde_json::{json, Value};

mod content;

async fn health() -> Json<Value> {
    Json(json!({"status": "ok"}))
}

#[tokio::main]
async fn main() {
    let app = Router::new()
        .route("/health", get(health))
        .merge(content::routes());

    let listener = tokio::net::TcpListener::bind("0.0.0.0:8080")
        .await
        .expect("failed to bind 0.0.0.0:8080");

    axum::serve(listener, app).await.expect("server failed");
}
