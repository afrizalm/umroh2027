use std::collections::HashMap;

use axum::{extract::Query, http::StatusCode, routing::post, Json, Router};
use serde::Deserialize;
use serde_json::{json, Value};

// Server-side proxy for the MyMemory translation API, so the browser
// never needs its own API key and the provider stays swappable in one
// place. On any provider failure the brief pins HTTP 502 with
// {"error": "translation unavailable"}.
//
// The endpoint is gated on the room code (?code=), like the chat: the
// MyMemory anonymous quota is shared and exhaustible, so the public
// URL must not be an open proxy for strangers to burn.
const MYMEMORY_URL: &str = "https://api.mymemory.translated.net/get";

#[derive(Deserialize)]
struct TranslateRequest {
    text: String,
    from: String,
    to: String,
}

fn is_lang(lang: &str) -> bool {
    lang == "id" || lang == "ar"
}

async fn translate(
    Query(query): Query<HashMap<String, String>>,
    Json(req): Json<TranslateRequest>,
) -> Result<Json<Value>, (StatusCode, Json<Value>)> {
    if query.get("code").map(|c| c.as_str()) != Some(crate::chat::room_code().as_str()) {
        return Err((
            StatusCode::FORBIDDEN,
            Json(json!({"error": "wrong room code"})),
        ));
    }
    if req.text.trim().is_empty() || !is_lang(&req.from) || !is_lang(&req.to) || req.from == req.to
    {
        return Err((
            StatusCode::BAD_REQUEST,
            Json(json!({"error": "invalid request"})),
        ));
    }

    let langpair = format!("{}|{}", req.from, req.to);
    let res = reqwest::Client::new()
        .get(MYMEMORY_URL)
        .query(&[("q", req.text.as_str()), ("langpair", langpair.as_str())])
        .timeout(std::time::Duration::from_secs(10))
        .send()
        .await;

    let translated = match res {
        Ok(resp) if resp.status().is_success() => resp
            .json::<Value>()
            .await
            .ok()
            // MyMemory can also report the error inside a 200 body
            // (e.g. responseStatus 429 when the daily free quota is
            // exhausted), so the body's own status must be 200 too.
            .filter(|body| body["responseStatus"].as_i64() == Some(200))
            .and_then(|body| {
                body["responseData"]["translatedText"]
                    .as_str()
                    .map(str::to_string)
            })
            .filter(|text| !text.trim().is_empty()),
        _ => None,
    };

    match translated {
        Some(text) => Ok(Json(json!({"translated": text}))),
        None => Err((
            StatusCode::BAD_GATEWAY,
            Json(json!({"error": "translation unavailable"})),
        )),
    }
}

pub fn routes() -> Router {
    Router::new().route("/api/translate", post(translate))
}
