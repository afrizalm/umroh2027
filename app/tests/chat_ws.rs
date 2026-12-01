// tests/chat_ws.rs (server running with ROOM_CODE=test-code)
use futures_util::{SinkExt, StreamExt};
use tokio_tungstenite::{connect_async, tungstenite::Message};

#[tokio::test]
async fn two_clients_exchange_messages() {
    let (mut a, _) = connect_async("ws://127.0.0.1:8080/ws/chat?code=test-code").await.unwrap();
    let (mut b, _) = connect_async("ws://127.0.0.1:8080/ws/chat?code=test-code").await.unwrap();
    a.send(Message::Text(r#"{"sender":"Suami","kind":"text","text":"halo"}"#.into())).await.unwrap();
    // Tests in this file run in parallel against the same room, so the
    // first broadcast B sees may belong to another test: read until
    // our own message arrives.
    let mut msg = String::new();
    for _ in 0..10 {
        msg = b.next().await.unwrap().unwrap().into_text().unwrap().to_string();
        if msg.contains("halo") { break; }
    }
    assert!(msg.contains("halo"));
    let history: serde_json::Value = reqwest::get("http://127.0.0.1:8080/api/chat/messages?code=test-code")
        .await.unwrap().json().await.unwrap();
    assert!(history.as_array().unwrap().iter().any(|m| m["text"] == "halo"));
}

#[tokio::test]
async fn wrong_code_is_rejected() {
    let res = connect_async("ws://127.0.0.1:8080/ws/chat?code=wrong").await;
    assert!(res.is_err());
}

#[tokio::test]
async fn location_message_is_broadcast_and_stored() {
    let (mut a, _) = connect_async("ws://127.0.0.1:8080/ws/chat?code=test-code").await.unwrap();
    let (mut b, _) = connect_async("ws://127.0.0.1:8080/ws/chat?code=test-code").await.unwrap();
    a.send(Message::Text(r#"{"sender":"Istri","kind":"location","lat":21.422487,"lon":39.826206}"#.into())).await.unwrap();
    // Same parallel-test caveat as two_clients_exchange_messages.
    let mut msg = String::new();
    for _ in 0..10 {
        msg = b.next().await.unwrap().unwrap().into_text().unwrap().to_string();
        if msg.contains("21.422487") { break; }
    }
    assert!(msg.contains("21.422487"));
    let history: serde_json::Value = reqwest::get("http://127.0.0.1:8080/api/chat/messages?code=test-code")
        .await.unwrap().json().await.unwrap();
    assert!(history.as_array().unwrap().iter().any(|m| {
        m["kind"] == "location" && m["lat"].as_f64() == Some(21.422487)
    }));
}

#[tokio::test]
async fn wrong_code_history_is_forbidden() {
    let res = reqwest::get("http://127.0.0.1:8080/api/chat/messages?code=wrong")
        .await.unwrap();
    assert_eq!(res.status(), 403);
}
