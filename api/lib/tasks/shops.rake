namespace :shops do
  desc "Mark obvious test shops. DRY_RUN=1 lists matches without writing. Refuses to run in production."
  task flag_test_shops: :environment do
    dry_run = ENV["DRY_RUN"] == "1"
    Shop.flag_obvious_test_shops!(dry_run: dry_run).each { |line| puts line }
  end

  desc "Create or update the Do Eat IE University pilot shop and menu."
  task seed_ie_pilot: :environment do
    IePilotSeed.call.each do |kind, counts|
      puts "#{kind}: #{counts[:created]} created, #{counts[:updated]} updated"
    end
  end
end
