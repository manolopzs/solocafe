require "test_helper"

class OsmCafeImporterTest < ActiveSupport::TestCase
  setup do
    @fixture = File.read(Rails.root.join("test/fixtures/files/osm_cafes.json"))
  end

  test "upserts independent cafes and skips chains and invalid elements" do
    query = nil
    importer = OsmCafeImporter.new(fetcher: lambda { |value|
      query = value
      @fixture
    })

    counts = importer.import

    assert_equal({ fetched: 6, skipped_chain: 2, skipped_invalid: 1, upserted: 3 }, counts)
    assert_equal OsmCafeImporter::QUERY, query
    assert_includes query, "40.312,-3.889,40.563,-3.518"
    assert_includes query, "out center tags;"
    assert_equal %w[node/101 node/102 way/201], Place.order(:osm_id).pluck(:osm_id)

    first = Place.find_by!(osm_id: "node/101")
    assert_equal "Cafe Uno", first.name
    assert_in_delta 40.4168, first.lat.to_f
    assert_in_delta(-3.7038, first.lng.to_f)
    assert_equal "Calle Mayor 10, 28013", first.address
    assert_equal "Mo-Fr 08:00-18:00", first.opening_hours

    assert_nil Place.find_by!(osm_id: "node/102").address
    way = Place.find_by!(osm_id: "way/201")
    assert_in_delta 40.4153, way.lat.to_f
    assert_in_delta(-3.7074, way.lng.to_f)
    assert_equal "Calle del Arenal", way.address
  end

  test "second run updates existing rows without changing the count" do
    data = JSON.parse(@fixture)
    importer = OsmCafeImporter.new(fetcher: ->(_query) { JSON.generate(data) })
    importer.import

    data["elements"].first["tags"]["name"] = "Cafe Actualizado"
    data["elements"].first["lat"] = 40.41690001
    data["elements"].first["tags"]["opening_hours"] = "Mo-Su 09:00-20:00"

    counts = nil
    assert_no_difference "Place.count" do
      counts = importer.import
    end

    assert_equal 3, counts[:upserted]
    updated = Place.find_by!(osm_id: "node/101")
    assert_equal "Cafe Actualizado", updated.name
    assert_in_delta 40.41690001, updated.lat.to_f
    assert_equal "Mo-Su 09:00-20:00", updated.opening_hours
  end

  test "refuses production before fetching" do
    fetched = false
    importer = OsmCafeImporter.new(
      fetcher: ->(_query) { fetched = true },
      environment: ActiveSupport::EnvironmentInquirer.new("production")
    )

    error = assert_raises(OsmCafeImporter::ProductionImportRefused) { importer.import }

    assert_not fetched
    assert_match "ALLOW_PRODUCTION_IMPORT=1", error.message
  end
end
