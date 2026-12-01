use axum::{http::StatusCode, routing::post, Json, Router};
use serde::Deserialize;
use serde_json::{json, Value};

// Server-side proxy for the MyMemory translation API, so the browser
// never needs its own API key and the provider stays swappable in one
// place. On any provider failure the brief pins HTTP 502 with
// {"error": "translation unavailable"}.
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
    Json(req): Json<TranslateRequest>,
) -> Result<Json<Value>, (StatusCode, Json<Value>)> {
    if req.text.trim().is_empty() || !is_lang(&req.from) || !is_lang(&req.to) {
        return Err((
            StatusCode::BAD_REQUEST,
            Json(json!({"error": "invalid request"})),
        ));
    }

    let langpair = format!("{}|{}", req.from, req.to);
    let res = reqwest::Client::new()
        .get(MYMEMORY_URL)
        .query(&[("q", req.text.as_str()), ("langpair", langpair.as_str())])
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
