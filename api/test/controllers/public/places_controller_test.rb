require "test_helper"

class Public::PlacesControllerTest < ActionDispatch::IntegrationTest
  PLACE_FIELDS = %w[address id lat lng name opening_hours].sort.freeze
  BBOX = { min_lat: 40.3, min_lng: -3.8, max_lat: 40.5, max_lng: -3.6 }.freeze

  teardown do
    Current.shop = nil
  end

  test "bbox filters places and exposes only documented fields" do
    Place.create!(osm_id: "node/1", name: "Cafe Osm", lat: 40.41, lng: -3.71, address: "Mayor 1", opening_hours: "Mo-Fr 08:00-18:00")
    Place.create!(osm_id: "node/2", name: "Cafe Osm Lejano", lat: 40.6, lng: -3.71)

    get "/public/places", params: BBOX

    assert_response :success
    places = response.parsed_body["places"]
    assert_equal [ "Cafe Osm" ], places.map { |place| place["name"] }
    assert places.all? { |place| place.keys.sort == PLACE_FIELDS }
    assert_equal "node/1", places.first["id"]
    assert_equal "Mayor 1", places.first["address"]
    assert_equal "Mo-Fr 08:00-18:00", places.first["opening_hours"]
    assert_in_delta 40.41, places.first["lat"]
    assert_in_delta(-3.71, places.first["lng"])
    assert_includes response.headers["Cache-Control"], "max-age=3600"
  end

  test "no bbox returns every place ordered by name" do
    Place.create!(osm_id: "node/2", name: "Zulu", lat: 40.6, lng: -3.71)
    Place.create!(osm_id: "node/1", name: "Alpha", lat: 40.41, lng: -3.71)

    get "/public/places"

    assert_response :success
    assert_equal %w[Alpha Zulu], response.parsed_body["places"].map { |place| place["name"] }
  end

  test "omits places matching a discoverable partner name or within 75 metres" do
    create_shop(name: "  Cafe Socio  ", slug: "cafe-socio", lat: 40.42, lng: -3.7)
    create_shop(name: "Cafe Cerrado", slug: "cafe-cerrado", lat: 40.43, lng: -3.7, operating_hours: closed_hours)
    create_shop(name: "Cafe Borrador", slug: "cafe-borrador", lat: 40.44, lng: -3.7, status: "draft")
    create_shop(name: "Sin Coordenadas", slug: "sin-coordenadas")
    Place.create!(osm_id: "node/name", name: "cafe socio", lat: 40.1, lng: -3.1)
    Place.create!(osm_id: "node/near", name: "Independent", lat: 40.4201, lng: -3.7)
    Place.create!(osm_id: "node/closed", name: "Near Closed", lat: 40.4301, lng: -3.7)
    Place.create!(osm_id: "node/draft", name: "Near Draft", lat: 40.4401, lng: -3.7)
    Place.create!(osm_id: "node/far", name: "Far Enough", lat: 40.421, lng: -3.7)
    Place.create!(osm_id: "node/no-coordinates", name: "Sin Coordenadas", lat: 40.41, lng: -3.71)

    get "/public/places", params: BBOX

    assert_response :success
    assert_equal [ "Far Enough", "Near Draft", "Sin Coordenadas" ], response.parsed_body["places"].map { |place| place["name"] }
  end

  test "rejects partial nonnumeric nonfinite out-of-range and inverted bboxes" do
    invalid_params = [
      { min_lat: 40.3 },
      BBOX.merge(min_lat: "not-a-number"),
      BBOX.merge(max_lng: "NaN"),
      BBOX.merge(min_lng: "Infinity"),
      BBOX.merge(min_lat: -90.1),
      BBOX.merge(max_lat: 90.1),
      BBOX.merge(min_lng: -180.1),
      BBOX.merge(max_lng: 180.1),
      BBOX.merge(min_lat: 40.5, max_lat: 40.3),
      BBOX.merge(min_lng: -3.6, max_lng: -3.8)
    ]

    invalid_params.each do |params|
      get "/public/places", params: params

      assert_response :bad_request
      assert_equal({ "error" => "invalid_bbox" }, response.parsed_body)
    end
  end

  private

  def create_shop(**attrs)
    Shop.create!({ currency: "EUR", status: "active", timezone: "Europe/Madrid" }.merge(attrs))
  end

  def closed_hours
    Shop::DAY_KEYS.index_with { { "is_open" => false } }
  end
end
