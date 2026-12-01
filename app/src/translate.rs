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
//
// MyMemory counts anonymous use at 5,000 chars/day per IP; supplying a
// valid contact email ('de' parameter) raises it to 50,000 chars/day
// (https://mymemory.translated.net/doc/usagelimits.php). No account or
// API key is needed — the email is only a contact address MyMemory can
// reach in case of trouble. Set it with env MYMEMORY_EMAIL; when unset,
// requests stay anonymous.
const MYMEMORY_URL: &str = "https://api.mymemory.translated.net/get";

fn mymemory_email() -> Option<String> {
    std::env::var("MYMEMORY_EMAIL")
        .ok()
        .map(|v| v.trim().to_string())
        .filter(|v| !v.is_empty())
}

fn build_query(text: &str, from: &str, to: &str, email: Option<&str>) -> Vec<(String, String)> {
    let mut params = vec![
        ("q".to_string(), text.to_string()),
        ("langpair".to_string(), format!("{}|{}", from, to)),
    ];
    if let Some(email) = email {
        params.push(("de".to_string(), email.to_string()));
    }
    params
}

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

    let params = build_query(
        &req.text,
        &req.from,
        &req.to,
        mymemory_email().as_deref(),
    );
    let res = reqwest::Client::new()
        .get(MYMEMORY_URL)
        .query(&params)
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

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn query_without_email_has_no_de_param() {
        let params = build_query("selamat pagi", "id", "ar", None);
        assert_eq!(params.len(), 2);
        assert_eq!(params[0], ("q".to_string(), "selamat pagi".to_string()));
        assert_eq!(params[1], ("langpair".to_string(), "id|ar".to_string()));
    }

    #[test]
    fn query_with_email_adds_de_param() {
        let params = build_query("selamat pagi", "id", "ar", Some("fritech@gmail.com"));
        assert_eq!(params.len(), 3);
        assert_eq!(params[2], ("de".to_string(), "fritech@gmail.com".to_string()));
    }
}
