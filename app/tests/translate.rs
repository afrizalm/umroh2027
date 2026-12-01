// tests/translate.rs
use serde_json::json;

const BASE: &str = "http://127.0.0.1:8080/api/translate";

#[tokio::test]
#[ignore] // needs internet; run explicitly
async fn translates_indonesian_to_arabic() {
    let res = reqwest::Client::new()
        .post(format!("{BASE}?code=test-code"))
        .json(&json!({"text": "selamat pagi", "from": "id", "to": "ar"}))
        .send()
        .await
        .unwrap();
    assert_eq!(res.status(), 200);
    let out = res.json::<serde_json::Value>().await.unwrap()["translated"]
        .as_str()
        .unwrap()
        .to_string();
    assert!(!out.is_empty() && out != "selamat pagi");
}

#[tokio::test]
async fn rejects_wrong_room_code() {
    let res = reqwest::Client::new()
        .post(format!("{BASE}?code=wrong-code"))
        .json(&json!({"text": "selamat pagi", "from": "id", "to": "ar"}))
        .send()
        .await
        .unwrap();
    assert_eq!(res.status(), 403);
    assert_eq!(
        res.json::<serde_json::Value>().await.unwrap()["error"],
        "wrong room code",
    );
}

#[tokio::test]
async fn rejects_missing_room_code() {
    let res = reqwest::Client::new()
        .post(BASE)
        .json(&json!({"text": "selamat pagi", "from": "id", "to": "ar"}))
        .send()
        .await
        .unwrap();
    assert_eq!(res.status(), 403);
}

#[tokio::test]
async fn rejects_same_source_and_target_language() {
    let res = reqwest::Client::new()
        .post(format!("{BASE}?code=test-code"))
        .json(&json!({"text": "selamat pagi", "from": "id", "to": "id"}))
        .send()
        .await
        .unwrap();
    assert_eq!(res.status(), 400);
}

#[tokio::test]
async fn rejects_empty_text_with_correct_code() {
    let res = reqwest::Client::new()
        .post(format!("{BASE}?code=test-code"))
        .json(&json!({"text": "   ", "from": "id", "to": "ar"}))
        .send()
        .await
        .unwrap();
    assert_eq!(res.status(), 400);
}
