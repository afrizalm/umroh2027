use std::path::PathBuf;

use rusqlite::{params, Connection};

// SQLite message store for the couple's chat (Task 9). The database
// file defaults to data/app.db so messages survive server restarts;
// tests (and local runs) can point elsewhere with CHAT_DB or
// DATABASE_PATH. data/app.db is git-ignored (see app/.gitignore).

pub fn db_path() -> PathBuf {
    if let Ok(path) = std::env::var("CHAT_DB") {
        return PathBuf::from(path);
    }
    if let Ok(path) = std::env::var("DATABASE_PATH") {
        return PathBuf::from(path);
    }
    PathBuf::from("data/app.db")
}

/// Open (creating if needed) the database and ensure the messages
/// table exists.
pub fn init() -> Connection {
    let path = db_path();
    if let Some(parent) = path.parent() {
        if !parent.as_os_str().is_empty() {
            std::fs::create_dir_all(parent).expect("failed to create database directory");
        }
    }
    let conn = Connection::open(&path).expect("failed to open chat database");
    conn.execute(
        "CREATE TABLE IF NOT EXISTS messages (
            id TEXT PRIMARY KEY,
            sender TEXT NOT NULL,
            kind TEXT NOT NULL,
            text TEXT,
            lat REAL,
            lon REAL,
            sent_at TEXT NOT NULL
        )",
        [],
    )
    .expect("failed to create messages table");
    conn
}

pub fn insert_message(conn: &Connection, msg: &crate::chat::ChatMessage) {
    conn.execute(
        "INSERT INTO messages (id, sender, kind, text, lat, lon, sent_at)
         VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7)",
        params![msg.id, msg.sender, msg.kind, msg.text, msg.lat, msg.lon, msg.sent_at],
    )
    .expect("failed to insert chat message");
}

pub fn list_messages(conn: &Connection) -> Vec<crate::chat::ChatMessage> {
    let mut stmt = conn
        .prepare(
            "SELECT id, sender, kind, text, lat, lon, sent_at
             FROM messages ORDER BY rowid",
        )
        .expect("failed to prepare history query");
    let rows = stmt
        .query_map([], |row| {
            Ok(crate::chat::ChatMessage {
                id: row.get(0)?,
                sender: row.get(1)?,
                kind: row.get(2)?,
                text: row.get(3)?,
                lat: row.get(4)?,
                lon: row.get(5)?,
                sent_at: row.get(6)?,
            })
        })
        .expect("failed to query history");
    rows.map(|row| row.expect("failed to read history row")).collect()
}
