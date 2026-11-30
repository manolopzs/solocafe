class Place < ApplicationRecord
  METERS_PER_DEGREE = 111_320.0

  validates :osm_id, presence: true, uniqueness: true
  validates :name, presence: true
  validates :lat, numericality: { greater_than_or_equal_to: -90, less_than_or_equal_to: 90 }
  validates :lng, numericality: { greater_than_or_equal_to: -180, less_than_or_equal_to: 180 }

  def self.in_bbox(min_lat: nil, min_lng: nil, max_lat: nil, max_lng: nil)
    places = order(:name)
    return places if min_lat.nil?

    places.where(lat: min_lat..max_lat, lng: min_lng..max_lng)
  end

  def near_any_shop?(shops, within_meters: 75)
    shops.any? do |shop|
      lat_delta = (lat.to_f - shop.lat.to_f) * METERS_PER_DEGREE
      lng_scale = METERS_PER_DEGREE * Math.cos(lat.to_f * Math::PI / 180)
      lng_delta = (lng.to_f - shop.lng.to_f) * lng_scale

      lat_delta**2 + lng_delta**2 <= within_meters**2
    end
  end
end
