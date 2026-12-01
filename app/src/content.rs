use axum::{routing::get, Json, Router};
use serde_json::Value;

// Serves the static JSON content files verbatim. The files are embedded
// at compile time with include_str!, so the API always matches the
// checked-in data and needs no runtime file access.
async fn serve(json: &'static str) -> Json<Value> {
    Json(serde_json::from_str(json).expect("content JSON must be valid"))
}

async fn guide() -> Json<Value> {
    serve(include_str!("../static/data/guide.json")).await
}

async fn itinerary() -> Json<Value> {
    serve(include_str!("../static/data/itinerary.json")).await
}

async fn doors() -> Json<Value> {
    serve(include_str!("../static/data/doors.json")).await
}

async fn phrasebook() -> Json<Value> {
    serve(include_str!("../static/data/phrasebook.json")).await
}

pub fn routes() -> Router {
    Router::new()
        .route("/api/guide", get(guide))
        .route("/api/itinerary", get(itinerary))
        .route("/api/doors", get(doors))
        .route("/api/phrasebook", get(phrasebook))
}
