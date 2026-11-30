require "test_helper"
require "rake"

class IePilotSeedTest < ActiveSupport::TestCase
  setup do
    Api::Application.load_tasks unless Rake::Task.task_defined?("shops:seed_ie_pilot")
    Current.shop = nil
  end

  test "rake task seeds the complete menu once and reruns without duplicates" do
    capture_io do
      Rake::Task["shops:seed_ie_pilot"].reenable
      Rake::Task["shops:seed_ie_pilot"].invoke
    end
    output, = capture_io do
      Rake::Task["shops:seed_ie_pilot"].reenable
      Rake::Task["shops:seed_ie_pilot"].invoke
    end

    shop = Shop.find_by!(slug: "do-eat-ie")
    assert_equal "Do Eat (IE University)", shop.name
    assert_equal "EUR", shop.currency
    assert_equal "es", shop.locale
    assert_equal "Europe/Madrid", shop.timezone
    assert_equal false, shop.test_shop
    assert_equal "active", shop.status
    assert shop.accepting_pickup
    assert_nil shop.owner
    assert_nil shop.address
    assert_equal({ "is_open" => true, "open" => "09:00", "close" => "20:00" }, shop.operating_hours["mon"])
    assert_equal({ "is_open" => false }, shop.operating_hours["sat"])
    assert_equal({ "is_open" => false }, shop.operating_hours["sun"])

    Current.set(shop: shop) do
      assert_equal 2, shop.menu_categories.count
      assert_equal 8, shop.menu_items.count
      assert_equal 6, shop.modifier_groups.count
      assert_equal 12, ItemModifierLink.where(item_id: shop.menu_items.select(:id)).count
      assert_equal [ "Small", "Large" ], size_group_for(shop, "Espresso").modifier_options.order(:sort_order).pluck(:name)
      assert_equal 85, size_group_for(shop, "Espresso").modifier_options.find_by!(name: "Large").price_cents
      assert_equal 110, size_group_for(shop, "Cappuccino").modifier_options.find_by!(name: "Large").price_cents
      assert_empty shop.menu_items.find_by!(name: "Infusion").modifier_groups
      assert_equal [ "Milk" ], shop.menu_items.find_by!(name: "Tea + milk").modifier_groups.pluck(:name)
      assert_equal [ "Milk" ], shop.menu_items.find_by!(name: "Matcha tea").modifier_groups.pluck(:name)
      milk = shop.modifier_groups.find_by!(name: "Milk")
      assert_equal [ "Whole", "Skimmed", "Semi-skimmed", "Lactose-free", "Soy", "Oat", "Almond" ], milk.modifier_options.order(:sort_order).pluck(:name)
      assert_equal [ 1, 1 ], [ milk.min_select, milk.max_select ]
      assert milk.modifier_options.all? { |option| option.price_cents.zero? }
      assert ItemModifierLink.where(item_id: shop.menu_items.select(:id)).all?(&:is_required)
    end

    assert_includes output, "shops: 0 created, 0 updated"
    assert_includes output, "menu_items: 0 created, 0 updated"
  end

  test "refuses production without explicit permission" do
    error = assert_raises(IePilotSeed::ProductionSeedRefused) do
      IePilotSeed.call(environment: ActiveSupport::EnvironmentInquirer.new("production"), allow_production: false)
    end

    assert_includes error.message, "ALLOW_PRODUCTION_SEED=1"
    assert_not Shop.exists?(slug: "do-eat-ie")
  end

  test "does not change another shop or its menu" do
    other = Shop.create!(name: "Main", slug: "main", currency: "EUR")
    Current.set(shop: other) do
      category = other.menu_categories.create!(name: "Coffees", sort_order: 8)
      item = other.menu_items.create!(name: "Latte", category: category, price_cents: 999, sort_order: 8)
      milk = other.modifier_groups.create!(name: "Milk", min_select: 0, max_select: 2, sort_order: 8)
      option = milk.modifier_options.create!(name: "Whole", price_cents: 25, sort_order: 8)
      link = item.item_modifier_links.create!(group: milk, is_required: false)
      before = [ other, category, item, milk, option, link ].map { |record| [ record.class.name, record.id, record.attributes ] }

      IePilotSeed.call

      after = [ other, category, item, milk, option, link ].map { |record| [ record.class.name, record.id, record.reload.attributes ] }
      assert_equal before, after
      assert_equal 1, other.menu_categories.count
      assert_equal 1, other.menu_items.count
      assert_equal 1, other.modifier_groups.count
      assert_equal 1, item.item_modifier_links.count
    end
  end

  private

  def size_group_for(shop, item_name)
    shop.menu_items.find_by!(name: item_name).modifier_groups.find_by!(name: "Size")
  end
end
