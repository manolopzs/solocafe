module Public
  class PlacesController < ApplicationController
    include PublicHttpCache

    BBOX_PARAMS = %i[min_lat min_lng max_lat max_lng].freeze

    def index
      bbox = valid_bbox
      if bbox.nil?
        render json: { error: "invalid_bbox" }, status: :bad_request
        return
      end

      shops = TenantScoped.unscoped_for_system do
        Shop.discoverable.where.not(lat: nil).where.not(lng: nil).to_a
      end
      partner_names = shops.map { |shop| shop.name.to_s.strip.downcase }
      places = Place.in_bbox(**bbox).reject do |place|
        partner_names.include?(place.name.strip.downcase) || place.near_any_shop?(shops)
      end

      render_public_json({ places: places.map { |place| place_payload(place) } }, max_age: 3600)
    end

    private

    def valid_bbox
      provided = BBOX_PARAMS.select { |key| params.key?(key) }
      return {} if provided.empty?
      return nil unless provided.length == BBOX_PARAMS.length

      bbox = BBOX_PARAMS.index_with { |key| Float(params[key]) }
      return nil unless bbox.values.all?(&:finite?)
      return nil unless bbox[:min_lat].between?(-90.0, 90.0) && bbox[:max_lat].between?(-90.0, 90.0)
      return nil unless bbox[:min_lng].between?(-180.0, 180.0) && bbox[:max_lng].between?(-180.0, 180.0)
      return nil if bbox[:min_lat] > bbox[:max_lat] || bbox[:min_lng] > bbox[:max_lng]

      bbox
    rescue ArgumentError, TypeError
      nil
    end

    def place_payload(place)
      {
        id: place.osm_id,
        name: place.name,
        address: place.address,
        lat: place.lat.to_f,
        lng: place.lng.to_f,
        opening_hours: place.opening_hours
      }
    end
  end
end
