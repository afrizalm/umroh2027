// tests/content.rs
#[tokio::test]
async fn guide_has_five_rukun_in_order() {
    let guide: serde_json::Value = reqwest::get("http://127.0.0.1:8080/api/guide")
        .await
        .unwrap()
        .json()
        .await
        .unwrap();
    let steps: Vec<&str> = guide["steps"]
        .as_array()
        .unwrap()
        .iter()
        .map(|s| s["id"].as_str().unwrap())
        .collect();
    assert_eq!(steps, ["niat-ihram", "tawaf", "sai", "cukur", "tertib"]);
    assert!(guide["steps"]
        .as_array()
        .unwrap()
        .iter()
        .flat_map(|s| s
            .get("doa")
            .and_then(|d| d.as_array())
            .map(|v| v.iter())
            .into_iter()
            .flatten())
        .all(|d| d["source"].as_str().map(|s| !s.is_empty()).unwrap_or(false)));
}

#[tokio::test]
async fn itinerary_matches_dream_tour_package() {
    let it: serde_json::Value = reqwest::get("http://127.0.0.1:8080/api/itinerary")
        .await
        .unwrap()
        .json()
        .await
        .unwrap();
    assert_eq!(it["outbound"]["flight"], "SV 817");
    assert_eq!(it["outbound"]["depart"], "2027-01-17T10:00+07:00");
    assert_eq!(it["return"]["flight"], "SV 826");
    assert_eq!(it["hotels"]["makkah"]["name"], "Anjum");
    assert_eq!(it["hotels"]["makkah"]["distance_m"], 250);
    assert_eq!(it["hotels"]["madinah"]["name"], "Nozol Royal Inn");
    assert_eq!(it["days"].as_array().unwrap().len(), 9);
}

#[tokio::test]
async fn doors_lists_five_main_gates() {
    let doors: serde_json::Value = reqwest::get("http://127.0.0.1:8080/api/doors")
        .await
        .unwrap()
        .json()
        .await
        .unwrap();
    let gates = doors["gates"].as_array().unwrap();
    assert_eq!(gates.len(), 5);
    for g in gates {
        assert!(g["id"].as_str().map(|s| !s.is_empty()).unwrap_or(false));
        assert!(g["name"].as_str().map(|s| !s.is_empty()).unwrap_or(false));
        assert!(g["side"].as_str().map(|s| !s.is_empty()).unwrap_or(false));
        assert!(g["position"]["x"].is_number());
        assert!(g["position"]["z"].is_number());
        assert!(g["description"]
            .as_str()
            .map(|s| !s.is_empty())
            .unwrap_or(false));
    }
}

#[tokio::test]
async fn phrasebook_has_at_least_twenty_phrases() {
    let pb: serde_json::Value = reqwest::get("http://127.0.0.1:8080/api/phrasebook")
        .await
        .unwrap()
        .json()
        .await
        .unwrap();
    let phrases = pb["phrases"].as_array().unwrap();
    assert!(
        phrases.len() >= 20,
        "expected >= 20 phrases, got {}",
        phrases.len()
    );
    for p in phrases {
        assert!(p["id"].as_str().map(|s| !s.is_empty()).unwrap_or(false));
        assert!(p["arabic"].as_str().map(|s| !s.is_empty()).unwrap_or(false));
        assert!(p["latin"].as_str().map(|s| !s.is_empty()).unwrap_or(false));
        assert!(p["meaning"]
            .as_str()
            .map(|s| !s.is_empty())
            .unwrap_or(false));
    }
}
