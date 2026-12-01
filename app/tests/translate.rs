// tests/translate.rs
#[tokio::test]
#[ignore] // needs internet; run explicitly
async fn translates_indonesian_to_arabic() {
    let res = reqwest::Client::new().post("http://127.0.0.1:8080/api/translate")
        .json(&serde_json::json!({"text": "selamat pagi", "from": "id", "to": "ar"}))
        .send().await.unwrap();
    assert_eq!(res.status(), 200);
    let out = res.json::<serde_json::Value>().await.unwrap()["translated"].as_str().unwrap().to_string();
    assert!(!out.is_empty() && out != "selamat pagi");
}
