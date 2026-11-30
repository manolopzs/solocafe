class IePilotSeed
  SHOP_SLUG = "do-eat-ie"
  COFFEES = [
    { name: "Espresso", small: 165, large: 250 },
    { name: "Americano", small: 165, large: 250 },
    { name: "Latte", small: 185, large: 265 },
    { name: "ColaCao", small: 195, large: 270 },
    { name: "Cappuccino", small: 240, large: 350 }
  ].freeze
  TEAS = [
    { name: "Infusion", price: 215, milk: false },
    { name: "Tea + milk", price: 260, milk: true },
    { name: "Matcha tea", price: 385, milk: true }
  ].freeze
  MILKS = [ "Whole", "Skimmed", "Semi-skimmed", "Lactose-free", "Soy", "Oat", "Almond" ].freeze

  class ProductionSeedRefused < StandardError; end

  def self.call(environment: Rails.env, allow_production: ENV["ALLOW_PRODUCTION_SEED"] == "1")
    new(environment: environment, allow_production: allow_production).call
  end

  def initialize(environment:, allow_production:)
    @environment = environment
    @allow_production = allow_production
    @counts = Hash.new { |counts, kind| counts[kind] = { created: 0, updated: 0 } }
  end

  def call
    if @environment.production? && !@allow_production
      raise ProductionSeedRefused, "shops:seed_ie_pilot refuses to run in production unless ALLOW_PRODUCTION_SEED=1"
    end

    Shop.transaction do
      shop = upsert(Shop.find_or_initialize_by(slug: SHOP_SLUG), shop_attributes, :shops)
      Current.set(shop: shop) { seed_menu(shop) }
    end

    @counts
  end

  private

  def shop_attributes
    hours = %w[mon tue wed thu fri].index_with do
      { "is_open" => true, "open" => "09:00", "close" => "20:00" }
    end
    hours["sat"] = { "is_open" => false }
    hours["sun"] = { "is_open" => false }

    {
      name: "Do Eat (IE University)",
      currency: "EUR",
      locale: "es",
      timezone: "Europe/Madrid",
      test_shop: false,
      status: "active",
      accepting_pickup: true,
      operating_hours: hours
    }
  end

  def seed_menu(shop)
    coffees = upsert(shop.menu_categories.find_or_initialize_by(name: "Coffees"), { sort_order: 0, is_active: true }, :menu_categories)
    teas = upsert(shop.menu_categories.find_or_initialize_by(name: "Teas"), { sort_order: 1, is_active: true }, :menu_categories)
    milk = upsert(shop.modifier_groups.find_or_initialize_by(name: "Milk"), { min_select: 1, max_select: 1, sort_order: 1 }, :modifier_groups)

    MILKS.each_with_index do |name, index|
      option = milk.modifier_options.find_or_initialize_by(name: name)
      upsert(option, { price_cents: 0, is_active: true, sort_order: index }, :modifier_options)
    end

    COFFEES.each_with_index do |data, index|
      item = upsert(
        shop.menu_items.find_or_initialize_by(name: data[:name]),
        { category: coffees, price_cents: data[:small], sort_order: index, is_active: true, is_86ed: false },
        :menu_items
      )
      size = item.modifier_groups.find_by(name: "Size") || shop.modifier_groups.build(name: "Size")
      upsert(size, { min_select: 1, max_select: 1, sort_order: 0 }, :modifier_groups)
      seed_option(size, "Small", 0, 0)
      seed_option(size, "Large", data[:large] - data[:small], 1)
      link(item, size)
      link(item, milk)
    end

    TEAS.each_with_index do |data, index|
      item = upsert(
        shop.menu_items.find_or_initialize_by(name: data[:name]),
        { category: teas, price_cents: data[:price], sort_order: index, is_active: true, is_86ed: false },
        :menu_items
      )
      link(item, milk) if data[:milk]
    end
  end

  def seed_option(group, name, price_cents, sort_order)
    option = group.modifier_options.find_or_initialize_by(name: name)
    upsert(option, { price_cents: price_cents, is_active: true, sort_order: sort_order }, :modifier_options)
  end

  def link(item, group)
    link = item.item_modifier_links.find_or_initialize_by(group: group)
    upsert(link, { is_required: true }, :item_modifier_links)
  end

  def upsert(record, attributes, kind)
    counts = @counts[kind]
    record.assign_attributes(attributes)
    action = if record.new_record?
      :created
    elsif record.changed?
      :updated
    else
      return record
    end

    record.save!
    counts[action] += 1
    record
  end
end
