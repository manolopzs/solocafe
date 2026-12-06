require "test_helper"

class PlaceTest < ActiveSupport::TestCase
  test "is valid with complete global attributes and no current shop" do
    Current.shop = nil
    place = Place.new(valid_attributes)

    assert place.valid?
    assert_nothing_raised { place.save! }
    assert_nothing_raised { Place.find(place.id) }
  end

  test "requires osm id and name" do
    place = Place.new(valid_attributes.merge(osm_id: nil, name: " "))

    assert_not place.valid?
    assert place.errors.added?(:osm_id, :blank)
    assert place.errors.added?(:name, :blank)
  end

  test "requires a unique osm id" do
    Place.create!(valid_attributes)
    duplicate = Place.new(valid_attributes.merge(name: "Another Cafe"))

    assert_not duplicate.valid?
    assert duplicate.errors.added?(:osm_id, :taken, value: "node/123")
  end

  test "validates latitude and longitude ranges" do
    [
      [ :lat, -90.000001 ],
      [ :lat, 90.000001 ],
      [ :lng, -180.000001 ],
      [ :lng, 180.000001 ]
    ].each do |attribute, value|
      place = Place.new(valid_attributes.merge(attribute => value))

      assert_not place.valid?
      assert place.errors[attribute].present?
    end
  end

  test "accepts latitude and longitude boundaries" do
    place = Place.new(valid_attributes.merge(lat: -90, lng: 180))

    assert place.valid?
  end

  private

  def valid_attributes
    {
      osm_id: "node/123",
      name: "Cafe Independiente",
      lat: 40.4168,
      lng: -3.7038,
      address: "Calle Mayor 10, 28013",
      opening_hours: "Mo-Fr 08:00-18:00"
    }
  end
end
