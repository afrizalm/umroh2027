// tests/health.rs
#[tokio::test]
async fn health_returns_ok() {
    let client = reqwest::Client::new();
    let res = client.get("http://127.0.0.1:8080/health").send().await.unwrap();
    assert_eq!(res.status(), 200);
    assert_eq!(res.json::<serde_json::Value>().await.unwrap()["status"], "ok");
}
