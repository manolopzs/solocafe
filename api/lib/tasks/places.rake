namespace :places do
  desc "Import independent Madrid cafes from OpenStreetMap. Refuses production unless ALLOW_PRODUCTION_IMPORT=1."
  task import_madrid: :environment do
    OsmCafeImporter.new.import.each { |key, value| puts "#{key}=#{value}" }
  end
end
