#[test]
fn kaaba_to_masjid_nabawi_is_about_340km() {
    let d = umrah_guide::geo::haversine_meters(21.422487, 39.826206, 24.4672, 39.6111);
    assert!((335_000.0..345_000.0).contains(&d), "got {d}");
}

#[test]
fn same_point_is_zero() {
    assert_eq!(umrah_guide::geo::haversine_meters(21.422487, 39.826206, 21.422487, 39.826206), 0.0);
}
