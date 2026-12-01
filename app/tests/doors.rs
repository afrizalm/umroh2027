// tests/doors.rs
#[tokio::test]
async fn doors_have_model_positions() {
    let doors: serde_json::Value = reqwest::get("http://127.0.0.1:8080/api/doors")
        .await.unwrap().json().await.unwrap();
    let list = doors["gates"].as_array().unwrap();
    assert!(!list.is_empty());
    assert!(list.iter().all(|g|
        g["position"]["x"].is_number() && g["position"]["z"].is_number()
        && !g["name"].as_str().unwrap().is_empty()));
}
