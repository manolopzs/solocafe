require "test_helper"

class OrdersControllerTest < ActionDispatch::IntegrationTest
  setup do
    @owner = User.create!(email: "owner@example.com", password: "password123")
    @other_user = User.create!(email: "other@example.com", password: "password123")

    @shop = Shop.create!(name: "Cafe A", slug: "cafe-a", currency: "MXN", owner: @owner)
    @other_shop = Shop.create!(name: "Cafe B", slug: "cafe-b", currency: "MXN", owner: @other_user)

    ShopMember.create!(shop: @shop, user: @owner, role: :owner)
    ShopMember.create!(shop: @other_shop, user: @other_user, role: :owner)

    @order = create_order(@shop)
    @other_order = create_order(@other_shop)

    @token = JsonWebToken.encode(user_id: @owner.id)
  end

  test "kitchen list excludes unpaid orders" do
    unpaid = Order.create!(
      shop: @shop,
      status: "pending_payment",
      payment_status: "pending",
      subtotal_cents: 1000,
      total_cents: 1000,
      currency: "MXN",
      pickup_type: "asap",
      customer_name: "Guest",
      customer_phone: "5550000000"
    )

    get shop_orders_url(@shop), headers: auth_headers
    assert_response :success

    order_ids = response.parsed_body["orders"].map { |o| o["id"] }
    assert_includes order_ids, @order.id
    assert_not_includes order_ids, unpaid.id
    assert_not_includes order_ids, @other_order.id
  end

  test "staff cannot move an unpaid order to received" do
    unpaid = Order.create!(
      shop: @shop,
      status: "pending_payment",
      payment_status: "pending",
      subtotal_cents: 1000,
      total_cents: 1000,
      currency: "MXN",
      pickup_type: "asap",
      customer_name: "Guest",
      customer_phone: "5551111111"
    )

    patch shop_order_url(@shop, unpaid), params: { order: { status: "received" } }, headers: auth_headers
    assert_response :unprocessable_entity
    assert_equal "pending_payment", unpaid.reload.status

    patch shop_order_url(@shop, unpaid), params: { order: { status: "preparing" } }, headers: auth_headers
    assert_response :unprocessable_entity
    assert_equal "pending_payment", unpaid.reload.status
  end

  test "staff can advance a paid order from received to preparing" do
    patch shop_order_url(@shop, @order), params: { order: { status: "preparing" } }, headers: auth_headers
    assert_response :success
    assert_equal "preparing", @order.reload.status
    Current.shop = @shop
    assert_equal 0, Event.where(order: @order, event_type: "order.kitchen_new").count
  end

  test "kitchen view returns open paid and counter tickets sync policy and shop alerts" do
    preparing = create_order(@shop, status: "preparing")
    ready = create_order(@shop, status: "ready", payment_status: "refunded")
    counter = create_order(@shop, payment_status: "pay_at_counter")
    picked_up = create_order(@shop, status: "picked_up")
    cancelled = create_order(@shop, status: "cancelled")
    unpaid = create_order(@shop, status: "pending_payment", payment_status: "pending")

    recent = Event.create!(shop: @shop, order: @order, event_type: "order.kitchen_new", payload: {})
    recent.update_column(:created_at, 1.minute.ago)
    stale = Event.create!(shop: @shop, order: preparing, event_type: "order.kitchen_new", payload: {})
    stale.update_column(:created_at, 2.hours.ago)
    foreign = Event.create!(shop: @other_shop, order: @other_order, event_type: "order.kitchen_new", payload: {})
    foreign.update_column(:created_at, 1.minute.ago)

    get shop_orders_url(@shop),
      params: { view: "kitchen", since: 30.minutes.ago.iso8601(6) },
      headers: auth_headers
    assert_response :success

    body = response.parsed_body
    order_ids = body["orders"].map { |order| order["id"] }
    assert_includes order_ids, @order.id
    assert_includes order_ids, preparing.id
    assert_includes order_ids, ready.id
    assert_includes order_ids, counter.id
    assert_not_includes order_ids, picked_up.id
    assert_not_includes order_ids, cancelled.id
    assert_not_includes order_ids, unpaid.id
    assert_not_includes order_ids, @other_order.id

    assert_equal [ 1000, 2000, 4000, 8000, 16000, 30000 ], body["sync"]["retry_delays_ms"]
    assert_equal 5000, body["sync"]["poll_interval_ms"]
    assert body["sync"]["server_time"].present?

    received = body["orders"].find { |order| order["id"] == @order.id }
    assert_equal [ "preparing", "cancelled" ], received["allowed_transitions"]

    alert_ids = body["alerts"].map { |alert| alert["order_id"] }
    assert_equal [ @order.id ], alert_ids
    assert_equal "order.kitchen_new", body["alerts"].first["event_type"]
    assert_not_includes alert_ids, foreign.order_id
  end

  test "kitchen view rejects an invalid since cursor" do
    get shop_orders_url(@shop), params: { view: "kitchen", since: "nope" }, headers: auth_headers
    assert_response :unprocessable_entity
  end

  test "kitchen view is forbidden for another shop" do
    get shop_orders_url(@other_shop), params: { view: "kitchen" }, headers: auth_headers
    assert_response :forbidden
  end

  test "cancelling an order releases its pickup slot" do
    Current.shop = @shop
    slot = @shop.pickup_slots.create!(
      slot_date: Date.current + 3,
      start_time: "09:00:00",
      end_time: "09:15:00",
      capacity: 2
    )
    SlotReservation.create!(slot: slot, order: @order)
    @order.update!(pickup_slot: slot, pickup_type: "scheduled")

    patch shop_order_url(@shop, @order), params: { order: { status: "cancelled" } }, headers: auth_headers
    assert_response :success
    assert_equal "cancelled", @order.reload.status
    assert_nil @order.slot_reservation
  end

  test "staff can list their own shop orders" do
    get shop_orders_url(@shop), headers: auth_headers
    assert_response :success

    order_ids = response.parsed_body["orders"].map { |o| o["id"] }
    assert_includes order_ids, @order.id
    assert_not_includes order_ids, @other_order.id
  end

  test "staff order list includes pay at counter orders" do
    counter = create_order(@shop, payment_status: "pay_at_counter")

    get shop_orders_url(@shop), headers: auth_headers

    assert_response :success
    assert_includes response.parsed_body["orders"].map { |order| order["id"] }, counter.id
  end

  test "staff cannot list another shop orders" do
    get shop_orders_url(@other_shop), headers: auth_headers
    assert_response :forbidden
  end

  test "staff cannot update another shop order" do
    patch shop_order_url(@other_shop, @other_order), params: { status: "ready" }, headers: auth_headers
    assert_response :forbidden
  end

  test "customer can list recent paid orders for a shop" do
    customer_user = User.create!(email: "customer@example.com", password: "password123")
    customer = Customer.create!(user: customer_user, name: "Cliente", phone: "+525555555555")
    customer_order = Order.create!(
      shop: @shop,
      customer: customer,
      status: "received",
      payment_status: "succeeded",
      subtotal_cents: 1000,
      total_cents: 1000,
      currency: "MXN",
      pickup_type: "asap"
    )

    token = JsonWebToken.encode(user_id: customer_user.id)
    get recent_shop_orders_url(@shop), headers: { "Authorization" => "Bearer #{token}" }
    assert_response :success

    order_ids = response.parsed_body["orders"].map { |o| o["id"] }
    assert_includes order_ids, customer_order.id
  end

  test "recent orders exclude cancelled orders" do
    customer_user = User.create!(email: "customer2@example.com", password: "password123")
    customer = Customer.create!(user: customer_user, name: "Cliente", phone: "+525555555556")
    Order.create!(
      shop: @shop,
      customer: customer,
      status: "cancelled",
      payment_status: "succeeded",
      subtotal_cents: 1000,
      total_cents: 1000,
      currency: "MXN",
      pickup_type: "asap"
    )

    token = JsonWebToken.encode(user_id: customer_user.id)
    get recent_shop_orders_url(@shop), headers: { "Authorization" => "Bearer #{token}" }
    assert_response :success

    assert_empty response.parsed_body["orders"]
  end

  test "marking an order ready notifies that customer and not another shop" do
    preparing = create_order(@shop, status: "preparing")
    other = create_order(@other_shop, status: "preparing")
    Current.set(shop: @shop) do
      PushDevice.register!(
        shop: @shop,
        user: nil,
        attributes: {
          platform: "web",
          audience: "customer",
          order_id: preparing.id,
          endpoint: "https://push.example/customer",
          p256dh: "customer-p256dh",
          auth_key: "customer-auth"
        }
      )
    end
    Current.set(shop: @other_shop) do
      PushDevice.register!(
        shop: @other_shop,
        user: nil,
        attributes: {
          platform: "web",
          audience: "customer",
          order_id: other.id,
          endpoint: "https://push.example/other-customer",
          p256dh: "other-p256dh",
          auth_key: "other-auth"
        }
      )
    end

    previous = CustomerReadyPushJob.enqueue_after_transaction_commit
    CustomerReadyPushJob.enqueue_after_transaction_commit = false
    assert_enqueued_jobs 1, only: CustomerReadyPushJob do
      patch shop_order_url(@shop, preparing), params: { order: { status: "ready" } }, headers: auth_headers
    end
    CustomerReadyPushJob.enqueue_after_transaction_commit = previous
    job = queue_adapter.enqueued_jobs.reverse.find { |entry| entry[:job] == CustomerReadyPushJob }
    assert_equal @shop.id, job[:args][0]
    assert_equal preparing.id, job[:args][2]["order_id"]
    assert_equal "Tu pedido está listo", job[:args][2]["title"]

    assert_response :success
    assert_equal "ready", preparing.reload.status
    TenantScoped.unscoped_for_system do
      notification = Notification.find_by!(order: preparing, notification_type: "order.ready")
      assert_equal "web_push", notification.channel
      assert_equal @shop.id, notification.shop_id
      assert_equal 0, Notification.where(order: other, notification_type: "order.ready").count
    end
    queued = ActiveJob::Base.queue_adapter.enqueued_jobs.select { |entry| entry[:job] == CustomerReadyPushJob }
    assert queued.all? { |entry| entry[:args][0] == @shop.id }
  end

  test "moving an order to preparing does not send the ready notification" do
    received = create_order(@shop, status: "received")

    assert_no_enqueued_jobs only: CustomerReadyPushJob do
      patch shop_order_url(@shop, received), params: { order: { status: "preparing" } }, headers: auth_headers
    end

    assert_response :success
    assert_equal 0, TenantScoped.unscoped_for_system { Notification.where(notification_type: "order.ready").count }
  end

  # Every attempt counts toward the limit, so the loop does not assert success.
  test "checkout returns 429 after too many order attempts from the same IP" do
    item = MenuItem.create!(shop: @shop, name: "Café", description: "Café con leche", price_cents: 280, prep_time_min: 4, is_active: true, is_86ed: false)
    customer_headers = customer_auth_headers

    travel_to Time.find_zone(@shop.timezone).local(2026, 10, 20, 10, 0, 0) do
      30.times do |i|
        post shop_orders_url(@shop), params: {
          order: {
            customer_name: "Cliente #{i}",
            customer_phone: "60000000#{i}",
            pickup_type: "asap",
            items: [ { menu_item_id: item.id, quantity: 1, modifier_option_ids: [] } ]
          }
        }, headers: customer_headers
      end

      post shop_orders_url(@shop), params: {
        order: {
          customer_name: "Bloqueado",
          customer_phone: "600000000",
          pickup_type: "asap",
          items: [ { menu_item_id: item.id, quantity: 1, modifier_option_ids: [] } ]
        }
      }, headers: customer_headers
    end

    assert_response :too_many_requests
    assert_equal "Too many attempts. Please wait a few minutes and try again.", response.parsed_body["error"]
  end

  test "guest checkout returns sign in required and does not create an order" do
    item = MenuItem.create!(shop: @shop, name: "Café", description: "Café con leche", price_cents: 280, prep_time_min: 4, is_active: true, is_86ed: false)

    assert_no_difference -> { TenantScoped.unscoped_for_system { Order.count } } do
      travel_to Time.find_zone(@shop.timezone).local(2026, 10, 20, 10, 0, 0) do
        post shop_orders_url(@shop), params: asap_order_params(item)
      end
    end

    assert_response :unauthorized
    assert_equal "sign_in_required", response.parsed_body["error"]
  end

  test "signed-in customer name falls back to the email local part" do
    user = User.create!(email: "fallback@example.com", password: "password123")
    Customer.create!(user: user, name: "")
    item = MenuItem.create!(shop: @shop, name: "Latte", price_cents: 4500, prep_time_min: 6, is_active: true, is_86ed: false)

    travel_to Time.find_zone(@shop.timezone).local(2026, 10, 20, 10, 0, 0) do
      post shop_orders_url(@shop), params: asap_order_params(item), headers: customer_auth_headers(user)
    end

    assert_response :created
    assert_equal "fallback", response.parsed_body.dig("order", "customer_name")
  end

  test "public order show accepts a valid access token and hides the phone" do
    @order.update!(customer_name: "Ana", customer_phone: "5551111111")

    get "/public/orders/#{@order.id}", params: { token: @order.guest_access_token }

    assert_response :success
    body = response.parsed_body["order"]
    assert_equal @order.id, body["id"]
    assert_equal "Ana", body["customer_name"]
    assert_not body.key?("customer_phone")
    assert body["access_token"].present?
    assert body["shop"]["name"].present?
    assert body["shop"]["locale"].present?
  end

  test "public order show accepts the access token header" do
    get "/public/orders/#{@order.id}", headers: { "X-Order-Token" => @order.guest_access_token }

    assert_response :success
    assert_equal @order.id, response.parsed_body.dig("order", "id")
  end

  test "public order show rejects an invalid access token" do
    get "/public/orders/#{@order.id}", params: { token: "not-a-token", customer_phone: "5551111111" }

    assert_response :forbidden
  end

  test "public order show rejects a token from another tenant" do
    get "/public/orders/#{@other_order.id}", params: { token: @order.guest_access_token }

    assert_response :forbidden

    get "/public/orders/#{@order.id}", headers: { "X-Order-Token" => @other_order.guest_access_token }

    assert_response :forbidden
  end

  test "signed-in customer creates a counter order using only the account identity" do
    user = User.create!(email: "signedin@example.com", password: "password123")
    customer = Customer.create!(user: user, name: "Ana", phone: "5559998888")
    item = MenuItem.create!(shop: @shop, name: "Latte", price_cents: 4500, prep_time_min: 6, is_active: true, is_86ed: false)

    travel_to Time.find_zone(@shop.timezone).local(2026, 10, 20, 10, 0, 0) do
      post shop_orders_url(@shop),
        params: {
          order: {
            customer_name: "Someone else",
            customer_phone: "5550000000",
            customer_email: "other@example.com",
            pickup_type: "asap",
            items: [ { menu_item_id: item.id, quantity: 1, modifier_option_ids: [] } ]
          }
        },
        headers: customer_auth_headers(user)
    end

    assert_response :created
    body = response.parsed_body["order"]
    created = TenantScoped.unscoped_for_system { Order.find(body["id"]) }
    assert_equal "received", created.status
    assert_equal "pay_at_counter", created.payment_status
    assert_equal customer.id, created.customer_id
    assert_equal "Ana", created.customer_name
    assert_equal "5559998888", created.customer_phone
    assert_equal "signedin@example.com", created.customer_email
    assert_equal 1, TenantScoped.unscoped_for_system {
      Event.where(order: created, event_type: "order.kitchen_new").count
    }
    assert_equal 0, TenantScoped.unscoped_for_system { LoyaltyStamp.where(order: created).count }
    assert_not body.key?("customer_phone")
  end

  test "asap checkout is rejected when the shop is closed" do
    item = MenuItem.create!(shop: @shop, name: "Latte", price_cents: 4500, prep_time_min: 5, is_active: true, is_86ed: false)

    travel_to Time.find_zone(@shop.timezone).local(2026, 10, 20, 22, 0, 0) do
      post shop_orders_url(@shop), params: asap_order_params(item), headers: customer_auth_headers
    end

    assert_response :unprocessable_entity
    assert_equal "shop_closed", response.parsed_body["error"]
  end

  test "checkout is rejected when the shop is not accepting pickup orders" do
    @shop.update!(accepting_pickup: false)
    item = MenuItem.create!(shop: @shop, name: "Latte", price_cents: 4500, prep_time_min: 5, is_active: true, is_86ed: false)

    travel_to Time.find_zone(@shop.timezone).local(2026, 10, 20, 10, 0, 0) do
      post shop_orders_url(@shop), params: asap_order_params(item), headers: customer_auth_headers
    end

    assert_response :unprocessable_entity
    assert_equal "not_accepting", response.parsed_body["error"]
  end

  test "estimated ready minutes come from the ordered items and the queue" do
    @order.update!(status: "picked_up")
    @shop.update!(prep_time_buffer_minutes: 10)
    MenuItem.create!(shop: @shop, name: "Galleta", price_cents: 2000, prep_time_min: 2, is_active: true, is_86ed: false)
    latte = MenuItem.create!(shop: @shop, name: "Latte", price_cents: 5000, prep_time_min: 9, is_active: true, is_86ed: false)
    Order.create!(
      shop: @shop,
      status: "preparing",
      payment_status: "succeeded",
      subtotal_cents: 1000,
      total_cents: 1000,
      currency: "MXN",
      pickup_type: "asap",
      customer_name: "Guest",
      customer_phone: "5550000000"
    )

    travel_to Time.find_zone(@shop.timezone).local(2026, 10, 20, 10, 0, 0) do
      post shop_orders_url(@shop), params: {
        order: {
          pickup_type: "asap",
          items: [ { menu_item_id: latte.id, quantity: 2, modifier_option_ids: [] } ]
        }
      }, headers: customer_auth_headers
    end

    assert_response :created
    assert_equal 29, response.parsed_body.dig("order", "estimated_ready_minutes")
    assert response.parsed_body.dig("order", "pickup_window_starts_at").present?
    assert response.parsed_body.dig("order", "pickup_window_ends_at").present?
  end

  test "usual order is the most frequent paid order at this shop" do
    user = User.create!(email: "regular@example.com", password: "password123")
    customer = Customer.create!(user: user, name: "Regular", phone: "5552223333")
    latte = MenuItem.create!(shop: @shop, name: "Latte", price_cents: 5000, prep_time_min: 5, is_active: true, is_86ed: false)
    cookie = MenuItem.create!(shop: @shop, name: "Galleta", price_cents: 2000, prep_time_min: 2, is_active: true, is_86ed: false)
    group = ModifierGroup.create!(shop: @shop, name: "Leche", min_select: 0, max_select: 1)
    oat = ModifierOption.create!(group: group, name: "Avena", price_cents: 0, is_active: true)
    ItemModifierLink.create!(item: latte, group: group)

    2.times { create_paid_line(customer, latte, [ oat ]) }
    create_paid_line(customer, cookie, [])

    token = JsonWebToken.encode(user_id: user.id)
    get usual_shop_order_url(@shop), headers: { "Authorization" => "Bearer #{token}" }

    assert_response :success
    usual = response.parsed_body["usual_order"]
    assert_equal 2, usual["times_ordered"]
    assert_equal true, usual["can_reorder"]
    assert_equal [ latte.id ], usual["items"].map { |item| item["menu_item_id"] }
    assert_equal [ oat.id ], usual["items"].first["modifier_option_ids"]
    assert_equal "Latte con Avena", usual["label"]

    latte.update!(is_86ed: true)
    get usual_shop_order_url(@shop), headers: { "Authorization" => "Bearer #{token}" }
    assert_equal false, response.parsed_body.dig("usual_order", "items", 0, "available")
    assert_equal "sold_out", response.parsed_body.dig("usual_order", "items", 0, "unavailable_reason")
  end

  test "your usual is this student's latest order, three distinct recent orders, and three usual items" do
    user = User.create!(email: "usual-student@example.com", password: "password123")
    customer = Customer.create!(user: user, name: "Student", phone: "5552227777")
    stranger = Customer.create!(
      user: User.create!(email: "usual-stranger@example.com", password: "password123"),
      name: "Stranger",
      phone: "5552228888"
    )
    latte = MenuItem.create!(shop: @shop, name: "Latte", price_cents: 450, prep_time_min: 5, is_active: true, is_86ed: false)
    cookie = MenuItem.create!(shop: @shop, name: "Cookie", price_cents: 200, prep_time_min: 1, is_active: true, is_86ed: false)
    americano = MenuItem.create!(shop: @shop, name: "Americano", price_cents: 300, prep_time_min: 3, is_active: true, is_86ed: false)
    cortado = MenuItem.create!(shop: @shop, name: "Cortado", price_cents: 320, prep_time_min: 3, is_active: true, is_86ed: false)
    size = ModifierGroup.create!(shop: @shop, name: "Size", min_select: 0, max_select: 1)
    milk = ModifierGroup.create!(shop: @shop, name: "Milk", min_select: 0, max_select: 1)
    large = ModifierOption.create!(group: size, name: "Large", price_cents: 50, is_active: true)
    oat = ModifierOption.create!(group: milk, name: "Oat", price_cents: 0, is_active: true)
    whole = ModifierOption.create!(group: milk, name: "Whole", price_cents: 0, is_active: true)

    latest = stamp(create_paid_line(customer, latte, [ large, oat ]), 10.minutes.ago)
    duplicate = stamp(create_paid_line(customer, latte, [ large, oat ]), 20.minutes.ago)
    cookie_order = stamp(create_paid_line(customer, cookie, []), 30.minutes.ago)
    americano_order = stamp(create_paid_line(customer, americano, [ oat ]), 40.minutes.ago)
    stamp(create_paid_line(customer, cortado, []), 50.minutes.ago)
    3.times { |index| stamp(create_paid_line(customer, latte, [ large, oat ]), (2 + index).days.ago) }
    stamp(create_paid_line(customer, latte, [ large, whole ]), 5.days.ago)
    stamp(create_paid_line(customer, cookie, []), 2.minutes.ago).update!(status: "cancelled")
    unpaid = create_paid_line(customer, latte, [ large, oat ])
    unpaid.update!(status: "pending_payment", payment_status: "pending", created_at: 1.minute.ago)
    stamp(create_paid_line(customer, MenuItem.create!(shop: @other_shop, name: "Espresso", price_cents: 250, prep_time_min: 2, is_active: true, is_86ed: false), []), 3.minutes.ago)
    4.times { stamp(create_paid_line(stranger, cortado, []), (10 + _1).hours.ago) }

    token = JsonWebToken.encode(user_id: user.id)
    orders_before = TenantScoped.unscoped_for_system { Order.count }
    customers_before = Customer.count
    get your_usual_shop_orders_url(@shop), headers: { "Authorization" => "Bearer #{token}" }
    assert_equal orders_before, TenantScoped.unscoped_for_system { Order.count }
    assert_equal customers_before, Customer.count

    assert_response :success
    body = response.parsed_body
    assert_equal latest.id, body.dig("latest_order", "id")
    assert_equal [ large.id, oat.id ], body.dig("latest_order", "items", 0, "modifiers").map { |modifier| modifier["option_id"] }
    assert_equal [ latest.id, cookie_order.id, americano_order.id ], body["recent_orders"].map { |order| order["id"] }
    assert_not_includes body["recent_orders"].map { |order| order["id"] }, duplicate.id

    usuals = body["usuals"]
    assert_equal [ latte.id, cookie.id, americano.id ], usuals.map { |item| item["menu_item_id"] }
    assert_equal [ "Latte", "Cookie", "Americano" ], usuals.map { |item| item["name"] }
    assert_equal 6, usuals.first["times_ordered"]
    assert_equal [ large.id, oat.id ], usuals.first["modifier_option_ids"]
    assert_equal [ "Large", "Oat" ], usuals.first["modifier_names"]
    assert_equal [ oat.id ], usuals.third["modifier_option_ids"]
  end

  test "a collected pay at counter order is your usual, a recent order, and a usual item" do
    user = User.create!(email: "counter-student@example.com", password: "password123")
    customer = Customer.create!(user: user, name: "Counter", phone: "5552229999")
    latte = MenuItem.create!(shop: @shop, name: "Latte", price_cents: 450, prep_time_min: 5, is_active: true, is_86ed: false)
    cookie = MenuItem.create!(shop: @shop, name: "Cookie", price_cents: 200, prep_time_min: 1, is_active: true, is_86ed: false)
    milk = ModifierGroup.create!(shop: @shop, name: "Milk", min_select: 0, max_select: 1)
    oat = ModifierOption.create!(group: milk, name: "Oat", price_cents: 0, is_active: true)

    collected = stamp(counter_order(customer, latte, [ oat ], "picked_up"), 10.minutes.ago)
    ready = stamp(counter_order(customer, cookie, [], "ready"), 20.minutes.ago)
    preparing = stamp(counter_order(customer, latte, [ oat ], "preparing"), 3.minutes.ago)
    cancelled = stamp(counter_order(customer, latte, [ oat ], "cancelled"), 2.minutes.ago)
    refunded = stamp(create_paid_line(customer, latte, [ oat ]), 1.minute.ago)
    refunded.update_columns(payment_status: "refunded", status: "picked_up")

    token = JsonWebToken.encode(user_id: user.id)
    get your_usual_shop_orders_url(@shop), headers: { "Authorization" => "Bearer #{token}" }

    assert_response :success
    body = response.parsed_body
    recent_ids = body["recent_orders"].map { |order| order["id"] }
    assert_equal collected.id, body.dig("latest_order", "id")
    assert_equal [ oat.id ], body.dig("latest_order", "items", 0, "modifiers").map { |modifier| modifier["option_id"] }
    assert_equal [ collected.id, ready.id ], recent_ids
    assert_not_includes recent_ids, preparing.id
    assert_not_includes recent_ids, cancelled.id
    assert_not_includes recent_ids, refunded.id
    assert_equal [ latte.id, cookie.id ], body["usuals"].map { |item| item["menu_item_id"] }
    assert_equal [ oat.id ], body.dig("usuals", 0, "modifier_option_ids")
  end

  test "your usual is empty for a signed-in user with no customer record and does not create one" do
    user = User.create!(email: "no-customer@example.com", password: "password123")
    token = JsonWebToken.encode(user_id: user.id)

    assert_no_difference "Customer.count" do
      get your_usual_shop_orders_url(@shop), headers: { "Authorization" => "Bearer #{token}" }
    end

    assert_response :success
    assert_nil response.parsed_body["latest_order"]
    assert_empty response.parsed_body["recent_orders"]
    assert_empty response.parsed_body["usuals"]
  end

  test "your usual requires a signed-in student" do
    get your_usual_shop_orders_url(@shop)
    assert_response :unauthorized
  end

  test "usual order ignores paid orders from another shop" do
    user = User.create!(email: "traveler@example.com", password: "password123")
    customer = Customer.create!(user: user, name: "Viaje", phone: "5552224444")
    home_item = MenuItem.create!(shop: @shop, name: "Latte", price_cents: 5000, prep_time_min: 5, is_active: true, is_86ed: false)
    other_item = MenuItem.create!(shop: @other_shop, name: "Espresso", price_cents: 3000, prep_time_min: 3, is_active: true, is_86ed: false)
    create_paid_line(customer, home_item, [])
    3.times { create_paid_line(customer, other_item, []) }

    token = JsonWebToken.encode(user_id: user.id)
    get usual_shop_order_url(@shop), headers: { "Authorization" => "Bearer #{token}" }

    assert_response :success
    assert_equal [ home_item.id ], response.parsed_body["usual_order"]["items"].map { |item| item["menu_item_id"] }
  end

  test "listing orders does not query once per order for the estimate" do
    item = MenuItem.create!(shop: @shop, name: "Latte", price_cents: 5000, prep_time_min: 5, is_active: true, is_86ed: false)
    create_order(@shop)
    baseline = query_count { get shop_orders_url(@shop), headers: auth_headers }
    assert_response :success

    4.times do
      order = create_order(@shop)
      order.order_items.create!(
        item: item,
        item_name_snapshot: item.name,
        unit_price_cents: item.price_cents,
        quantity: 1,
        subtotal_cents: item.price_cents
      )
    end

    loaded = query_count { get shop_orders_url(@shop), headers: auth_headers }
    assert_response :success
    assert_operator loaded - baseline, :<=, 4
  end

  test "redeeming a reward discounts the cheapest item on the server" do
    user = User.create!(email: "redeem@example.com", password: "password123")
    customer = Customer.create!(user: user, name: "Ana", phone: "5553334444")
    @shop.update!(loyalty_stamps_required: 1, loyalty_reward_text: "Un café gratis")
    earn_stamp(customer)
    cookie = MenuItem.create!(shop: @shop, name: "Galleta", price_cents: 2_000, prep_time_min: 2, is_active: true, is_86ed: false)
    latte = MenuItem.create!(shop: @shop, name: "Latte", price_cents: 5_000, prep_time_min: 5, is_active: true, is_86ed: false)
    token = JsonWebToken.encode(user_id: user.id)

    travel_to Time.find_zone(@shop.timezone).local(2026, 10, 20, 10, 0, 0) do
      post shop_orders_url(@shop),
        params: {
          order: {
            customer_name: "Ana",
            customer_phone: "5553334444",
            pickup_type: "asap",
            redeem_loyalty: true,
            discount_cents: 1,
            items: [
              { menu_item_id: cookie.id, quantity: 2, modifier_option_ids: [] },
              { menu_item_id: latte.id, quantity: 1, modifier_option_ids: [] }
            ]
          }
        },
        headers: { "Authorization" => "Bearer #{token}" }
    end

    assert_response :created
    body = response.parsed_body["order"]
    assert_equal 9_000, body["subtotal_cents"]
    assert_equal 2_000, body["discount_cents"]
    assert_equal 7_000, body["total_cents"]
    assert_equal true, body["loyalty_redeemed"]
    order = TenantScoped.unscoped_for_system { Order.find(body["id"]) }
    assert_equal 2_000, order.discount_cents
    assert_equal 7_000, order.total_cents
  end

  test "a client discount is ignored when the customer cannot redeem" do
    item = MenuItem.create!(shop: @shop, name: "Latte", price_cents: 4_500, prep_time_min: 5, is_active: true, is_86ed: false)
    user = User.create!(email: "noredeem@example.com", password: "password123")
    Customer.create!(user: user, name: "Ana", phone: "5553334455")
    token = JsonWebToken.encode(user_id: user.id)

    travel_to Time.find_zone(@shop.timezone).local(2026, 10, 20, 10, 0, 0) do
      post shop_orders_url(@shop),
        params: asap_order_params(item).deep_merge(order: { redeem_loyalty: true, discount_cents: 4_500 }),
        headers: { "Authorization" => "Bearer #{token}" }
    end

    assert_response :unprocessable_entity
    assert_equal "loyalty_unavailable", response.parsed_body["error"]
    assert_equal 0, TenantScoped.unscoped_for_system { Order.where(customer_name: "Ana").count }
  end

  test "stamps earned at another shop cannot be redeemed here" do
    user = User.create!(email: "traveler-loyalty@example.com", password: "password123")
    customer = Customer.create!(user: user, name: "Viaje", phone: "5553334466")
    @shop.update!(loyalty_stamps_required: 1)
    @other_shop.update!(loyalty_stamps_required: 1)
    earn_stamp(customer, @other_shop)
    item = MenuItem.create!(shop: @shop, name: "Latte", price_cents: 4_500, prep_time_min: 5, is_active: true, is_86ed: false)
    token = JsonWebToken.encode(user_id: user.id)

    travel_to Time.find_zone(@shop.timezone).local(2026, 10, 20, 10, 0, 0) do
      post shop_orders_url(@shop),
        params: asap_order_params(item).deep_merge(order: { redeem_loyalty: true }),
        headers: { "Authorization" => "Bearer #{token}" }
    end

    assert_response :unprocessable_entity
    assert_equal "loyalty_unavailable", response.parsed_body["error"]
  end

  test "cancelling a paid order removes the stamp it earned" do
    user = User.create!(email: "cancel-loyalty@example.com", password: "password123")
    customer = Customer.create!(user: user, name: "Ana", phone: "5553334477")
    order = create_order(@shop)
    order.update!(customer: customer)
    LoyaltyStamp.award_paid_order!(order)

    patch shop_order_url(@shop, order), params: { order: { status: "cancelled" } }, headers: auth_headers

    assert_response :success
    assert_equal "cancelled", order.reload.status
    Current.shop = @shop
    assert_equal 0, LoyaltyStamp.where(customer: customer, status: "earned").count
    assert_equal 1, LoyaltyStamp.where(customer: customer, status: "reversed").count
  end

  private

  def counter_order(customer, item, modifiers, status)
    order = create_paid_line(customer, item, modifiers)
    order.update_columns(payment_status: "pay_at_counter", status: status)
    order
  end

  def stamp(order, time)
    order.update_columns(created_at: time, updated_at: time)
    order
  end

  def auth_headers
    { "Authorization" => "Bearer #{@token}" }
  end

  def customer_auth_headers(user = nil)
    user ||= User.create!(email: "checkout@example.com", password: "password123")
    Customer.find_or_create_by!(user: user)
    token = JsonWebToken.encode(user_id: user.id)
    { "Authorization" => "Bearer #{token}" }
  end

  def create_order(shop, status: "received", payment_status: "succeeded")
    Order.create!(
      shop: shop,
      status: status,
      payment_status: payment_status,
      subtotal_cents: 1000,
      total_cents: 1000,
      currency: "MXN",
      pickup_type: "asap",
      customer_name: "Guest",
      customer_phone: "5550000000"
    )
  end

  def asap_order_params(item)
    {
      order: {
        customer_name: "Ana",
        customer_phone: "5550001111",
        pickup_type: "asap",
        items: [ { menu_item_id: item.id, quantity: 1, modifier_option_ids: [] } ]
      }
    }
  end

  def create_paid_line(customer, item, modifiers)
    order = Order.create!(
      shop: item.shop,
      customer: customer,
      status: "picked_up",
      payment_status: "succeeded",
      subtotal_cents: item.price_cents,
      total_cents: item.price_cents,
      currency: "MXN",
      pickup_type: "asap",
      customer_name: customer.name
    )
    order_item = order.order_items.create!(
      item: item,
      item_name_snapshot: item.name,
      unit_price_cents: item.price_cents,
      quantity: 1,
      subtotal_cents: item.price_cents
    )
    modifiers.each do |modifier|
      order_item.order_item_modifiers.create!(
        option: modifier,
        option_name_snapshot: modifier.name,
        price_cents: modifier.price_cents
      )
    end
    order
  end

  def earn_stamp(customer, shop = @shop)
    order = Order.create!(
      shop: shop,
      customer: customer,
      status: "pending_payment",
      payment_status: "pending",
      subtotal_cents: 1_000,
      total_cents: 1_000,
      currency: "MXN",
      pickup_type: "asap"
    )
    order.apply_successful_payment!
    order
  end

  def query_count
    count = 0
    callback = lambda do |_name, _start, _finish, _id, payload|
      next if payload[:name].in?(%w[SCHEMA CACHE])
      next if payload[:cached]
      next if payload[:sql].to_s.match?(/SCHEMA|pg_|sqlite_/)
      count += 1
    end
    ActiveSupport::Notifications.subscribed(callback, "sql.active_record") { yield }
    count
  end
end
