use std::collections::HashMap;
use std::sync::atomic::{AtomicU64, Ordering};
use std::sync::{Arc, Mutex};

use axum::{
    extract::{
        ws::{Message, WebSocket, WebSocketUpgrade},
        Query, State,
    },
    http::StatusCode,
    response::IntoResponse,
    routing::get,
    Json, Router,
};
use futures_util::{SinkExt, StreamExt};
use rusqlite::Connection;
use serde::{Deserialize, Serialize};
use serde_json::Value;
use tokio::sync::broadcast;

// Live chat: one WebSocket room for the couple (Task 9).
//
//   GET /ws/chat?code=<ROOM_CODE>          WebSocket room
//   GET /api/chat/messages?code=<ROOM_CODE> history from SQLite
//
// A wrong room code is rejected at the handshake (WS) / with HTTP 403
// (history), so a stranger with the public URL cannot join the room.
// Every message is stored in SQLite BEFORE it is broadcast, so the
// history survives a server restart.
//
// The room code comes from env ROOM_CODE, defaulting to "umrah-2027"
// for local development ONLY — production must set ROOM_CODE to a
// secret shared by the couple.
pub fn room_code() -> String {
    std::env::var("ROOM_CODE").unwrap_or_else(|_| "umrah-2027".to_string())
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ChatMessage {
    pub id: String,
    pub sender: String,
    pub kind: String,
    pub text: Option<String>,
    pub lat: Option<f64>,
    pub lon: Option<f64>,
    pub sent_at: String,
}

/// What a client sends. `kind` is "text" or "location"; the legacy
/// Task 8 shape used `type` for the same field, so it is accepted as
/// an alias. `id` and `sent_at` are assigned by the server.
#[derive(Debug, Deserialize)]
struct IncomingMessage {
    sender: String,
    #[serde(alias = "type")]
    kind: String,
    text: Option<String>,
    lat: Option<f64>,
    lon: Option<f64>,
}

#[derive(Clone)]
pub struct ChatState {
    db: Arc<Mutex<Connection>>,
    tx: broadcast::Sender<String>,
    room_code: String,
}

impl ChatState {
    pub fn new(db: Connection) -> Self {
        let (tx, _) = broadcast::channel(100);
        ChatState {
            db: Arc::new(Mutex::new(db)),
            tx,
            room_code: room_code(),
        }
    }
}

fn check_code(state: &ChatState, query: &HashMap<String, String>) -> bool {
    query.get("code").map(|c| c.as_str()) == Some(state.room_code.as_str())
}

static MESSAGE_COUNTER: AtomicU64 = AtomicU64::new(0);

fn new_message(incoming: IncomingMessage) -> ChatMessage {
    let now = chrono::Utc::now();
    let n = MESSAGE_COUNTER.fetch_add(1, Ordering::SeqCst);
    ChatMessage {
        id: format!("msg-{}-{}", now.timestamp_millis(), n),
        sender: incoming.sender,
        kind: incoming.kind,
        text: incoming.text,
        lat: incoming.lat,
        lon: incoming.lon,
        sent_at: now.to_rfc3339(),
    }
}

async fn history(
    State(state): State<ChatState>,
    Query(query): Query<HashMap<String, String>>,
) -> Result<Json<Vec<ChatMessage>>, (StatusCode, Json<Value>)> {
    if !check_code(&state, &query) {
        return Err((
            StatusCode::FORBIDDEN,
            Json(serde_json::json!({"error": "wrong room code"})),
        ));
    }
    let messages = {
        let conn = state.db.lock().expect("chat db lock poisoned");
        crate::db::list_messages(&conn)
    };
    Ok(Json(messages))
}

async fn ws_handler(
    ws: WebSocketUpgrade,
    State(state): State<ChatState>,
    Query(query): Query<HashMap<String, String>>,
) -> impl IntoResponse {
    // Reject a wrong code BEFORE the upgrade, so the WebSocket
    // handshake itself fails (the client sees a failed connect, not a
    // socket that is accepted and then closed).
    if !check_code(&state, &query) {
        return (StatusCode::FORBIDDEN, "wrong room code").into_response();
    }
    ws.on_upgrade(move |socket| handle_socket(socket, state))
}

async fn handle_socket(socket: WebSocket, state: ChatState) {
    let (mut sender, mut receiver) = socket.split();
    let mut rx = state.tx.subscribe();

    // Forward every broadcast message to this client.
    let send_task = tokio::spawn(async move {
        while let Ok(text) = rx.recv().await {
            if sender.send(Message::Text(text.into())).await.is_err() {
                break;
            }
        }
    });

    // Receive from this client: validate, store, then broadcast.
    while let Some(Ok(Message::Text(text))) = receiver.next().await {
        let incoming: Result<IncomingMessage, _> = serde_json::from_str(&text);
        let Ok(incoming) = incoming else { continue };
        if incoming.kind != "text" && incoming.kind != "location" {
            continue;
        }
        if incoming.sender.trim().is_empty() {
            continue;
        }
        let message = new_message(incoming);
        let stored = {
            let conn = state.db.lock().expect("chat db lock poisoned");
            crate::db::insert_message(&conn, &message);
            serde_json::to_string(&message).expect("message serializes")
        };
        // Store happened above, before this broadcast.
        let _ = state.tx.send(stored);
    }

    send_task.abort();
}

pub fn routes(state: ChatState) -> Router {
    Router::new()
        .route("/ws/chat", get(ws_handler))
        .route("/api/chat/messages", get(history))
        .with_state(state)
}
