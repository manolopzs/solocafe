require "json"
require "net/http"
require "uri"

class OsmCafeImporter
  class ProductionImportRefused < StandardError; end

  OVERPASS_URL = "https://overpass-api.de/api/interpreter"
  USER_AGENT = "SoloCafeMadridImporter/1.0 (OpenStreetMap independent cafe import)"
  MADRID_BBOX = "40.312,-3.889,40.563,-3.518"
  QUERY = <<~OVERPASS.freeze
    [out:json][timeout:60];
    (
      node["amenity"="cafe"](#{MADRID_BBOX});
      way["amenity"="cafe"](#{MADRID_BBOX});
    );
    out center tags;
  OVERPASS

  def initialize(fetcher: nil, environment: Rails.env, allow_production: ENV["ALLOW_PRODUCTION_IMPORT"])
    @fetcher = fetcher || method(:fetch)
    @environment = environment
    @allow_production = allow_production
  end

  def import
    if @environment.production? && @allow_production != "1"
      raise ProductionImportRefused, "places:import_madrid refuses to run in production unless ALLOW_PRODUCTION_IMPORT=1"
    end

    elements = JSON.parse(@fetcher.call(QUERY)).fetch("elements", [])
    counts = { fetched: elements.length, skipped_chain: 0, skipped_invalid: 0, upserted: 0 }

    elements.each do |element|
      tags = element["tags"].is_a?(Hash) ? element["tags"] : {}
      if tags.key?("brand") || tags.key?("brand:wikidata")
        counts[:skipped_chain] += 1
        next
      end

      attributes = attributes_for(element, tags)
      if attributes.nil?
        counts[:skipped_invalid] += 1
        next
      end

      place = Place.find_or_initialize_by(osm_id: attributes[:osm_id])
      place.assign_attributes(attributes)
      place.save!
      counts[:upserted] += 1
    end

    counts
  end

  private

  def attributes_for(element, tags)
    name = tags["name"].to_s.strip
    type = element["type"].to_s
    id = element["id"]
    return nil if name.empty? || !%w[node way].include?(type) || id.nil?

    coordinates = coordinates_for(element)
    return nil if coordinates.nil?

    {
      osm_id: "#{type}/#{id}",
      name: name,
      lat: coordinates.first,
      lng: coordinates.last,
      address: address_for(tags),
      opening_hours: tags["opening_hours"]
    }
  end

  def coordinates_for(element)
    center = element["center"].is_a?(Hash) ? element["center"] : {}
    lat = Float(element["lat"] || center["lat"])
    lng = Float(element["lon"] || center["lon"])
    return nil unless lat.finite? && lng.finite?
    return nil unless lat.between?(-90.0, 90.0) && lng.between?(-180.0, 180.0)

    [ lat, lng ]
  rescue ArgumentError, TypeError
    nil
  end

  def address_for(tags)
    street = tags["addr:street"].to_s.strip
    return nil if street.empty?

    house_number = tags["addr:housenumber"].to_s.strip
    postcode = tags["addr:postcode"].to_s.strip
    address = [ street, house_number ].reject(&:empty?).join(" ")
    postcode.empty? ? address : "#{address}, #{postcode}"
  end

  def fetch(query)
    uri = URI(OVERPASS_URL)
    request = Net::HTTP::Post.new(uri)
    request["User-Agent"] = USER_AGENT
    request.set_form_data("data" => query)

    response = Net::HTTP.start(uri.host, uri.port, use_ssl: true, open_timeout: 10, read_timeout: 60) do |http|
      http.request(request)
    end
    raise "Overpass request failed with HTTP #{response.code}" unless response.is_a?(Net::HTTPSuccess)

    response.body
  end
end
