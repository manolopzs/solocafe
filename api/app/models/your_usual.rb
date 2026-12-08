# Read-only view of one student's past orders at one shop: the latest order,
# the three newest orders that are not the same items and options, and the
# three items they have ordered the most, each with the options they pick most.
# A past order was paid, or it was pay at the counter and reached ready or picked up.
# Cancelled and refunded orders are left out.
class YourUsual
  PAST_ORDERS_SQL = <<~SQL.squish.freeze
    (orders.payment_status = 'succeeded' AND orders.status <> 'cancelled')
    OR (orders.payment_status = 'pay_at_counter' AND orders.status IN ('ready', 'picked_up'))
  SQL
  Result = Struct.new(:latest_order, :recent_orders, :usuals, keyword_init: true)
  UsualItem = Struct.new(
    :menu_item_id,
    :name,
    :times_ordered,
    :modifier_option_ids,
    :modifier_names,
    keyword_init: true
  )

  def self.for(customer:, shop:)
    orders = customer.orders
      .where(shop_id: shop.id)
      .where(PAST_ORDERS_SQL)
      .includes(order_items: :order_item_modifiers)
      .order(created_at: :desc)
      .to_a

    Result.new(
      latest_order: orders.first,
      recent_orders: distinct_orders(orders).first(3),
      usuals: top_items(orders)
    )
  end

  def self.distinct_orders(orders)
    seen = {}
    orders.each_with_object([]) do |order, picked|
      key = signature(order)
      next if seen[key]

      seen[key] = true
      picked << order
    end
  end

  def self.signature(order)
    order.order_items.map do |line|
      [ line.item_id, line.quantity, line.order_item_modifiers.map(&:option_id).sort ]
    end.sort
  end

  def self.top_items(orders)
    totals = Hash.new(0)
    latest_at = {}
    combos = Hash.new { |by_item, item_id| by_item[item_id] = {} }

    orders.each do |order|
      order.order_items.each do |line|
        totals[line.item_id] += line.quantity
        latest_at[line.item_id] = [ latest_at[line.item_id], order.created_at ].compact.max
        remember_combo(combos[line.item_id], line, order.created_at)
      end
    end

    totals.keys.sort_by { |item_id| [ -totals[item_id], -latest_at[item_id].to_f ] }.first(3).map do |item_id|
      winning = combos[item_id].values.max_by { |combo| [ combo[:quantity], combo[:at].to_f ] }
      UsualItem.new(
        menu_item_id: item_id,
        name: winning[:name],
        times_ordered: totals[item_id],
        modifier_option_ids: winning[:ids],
        modifier_names: winning[:names]
      )
    end
  end

  def self.remember_combo(combos, line, ordered_at)
    ids = line.order_item_modifiers.map(&:option_id)
    combo = (combos[ids.sort.freeze] ||= { quantity: 0, at: nil, ids: [], names: [], name: line.item_name_snapshot })
    combo[:quantity] += line.quantity
    return if combo[:at] && ordered_at < combo[:at]

    combo[:at] = ordered_at
    combo[:ids] = ids
    combo[:names] = line.order_item_modifiers.map(&:option_name_snapshot)
    combo[:name] = line.item_name_snapshot
  end
  private_class_method :distinct_orders, :signature, :top_items, :remember_combo
end
