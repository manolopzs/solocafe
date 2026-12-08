require "test_helper"

class OwnerControlsTest < ActionDispatch::IntegrationTest
  setup do
    @owner = User.create!(email: "owner-controls@example.com", password: "password123")
    @member = User.create!(email: "barista-controls@example.com", password: "password123")
    @stranger = User.create!(email: "stranger-controls@example.com", password: "password123")
    @customer_user = User.create!(email: "guest-controls@example.com", password: "password123")
    Customer.create!(user: @customer_user, name: "Ana", phone: "5550001111")

    @shop = Shop.create!(name: "Riverside", slug: "riverside-controls", currency: "EUR", owner: @owner)
    ShopMember.create!(shop: @shop, user: @owner, role: :owner)
    ShopMember.create!(shop: @shop, user: @member, role: :barista)

    @latte = MenuItem.create!(
      shop: @shop,
      name: "Latte",
      price_cents: 450,
      prep_time_min: 5,
      is_active: true,
      is_86ed: false
    )
  end

  test "a paused shop rejects a new order" do
    @shop.update!(accepting_pickup: false)

    travel_to open_hour do
      assert_no_new_order do
        post shop_orders_url(@shop), params: order_params(@latte), headers: auth_headers(@customer_user)
      end
    end

    assert_response :unprocessable_entity
    assert_equal "not_accepting", response.parsed_body["error"]
  end

  test "a sold-out item cannot be ordered" do
    @latte.update!(is_86ed: true)

    travel_to open_hour do
      assert_no_new_order do
        post shop_orders_url(@shop), params: order_params(@latte), headers: auth_headers(@customer_user)
      end
    end

    assert_response :unprocessable_entity
    assert_equal "item_unavailable", response.parsed_body["error"]
  end

  test "an owner can pause orders and set the prep time" do
    patch shop_url(@shop),
      params: { shop: { accepting_pickup: false, prep_time_buffer_minutes: 15 } },
      headers: auth_headers(@owner)

    assert_response :success
    @shop.reload
    assert_equal false, @shop.accepting_pickup
    assert_equal 15, @shop.prep_time_buffer_minutes
    assert_equal "Riverside", @shop.name
    assert_equal false, response.parsed_body.dig("shop", "accepting_pickup")
    assert_equal 15, response.parsed_body.dig("shop", "prep_time_buffer_minutes")
  end

  test "a shop member can change the same controls" do
    patch shop_url(@shop),
      params: { shop: { accepting_pickup: false, prep_time_buffer_minutes: 20 } },
      headers: auth_headers(@member)

    assert_response :success
    @shop.reload
    assert_equal false, @shop.accepting_pickup
    assert_equal 20, @shop.prep_time_buffer_minutes
  end

  test "someone who is not a shop member cannot change controls" do
    patch shop_url(@shop),
      params: { shop: { accepting_pickup: false, prep_time_buffer_minutes: 5 } },
      headers: auth_headers(@stranger)

    assert_response :not_found
    @shop.reload
    assert_equal true, @shop.accepting_pickup
    assert_equal 10, @shop.prep_time_buffer_minutes
  end

  test "a signed-out request cannot change controls" do
    patch shop_url(@shop), params: { shop: { accepting_pickup: false } }

    assert_response :unauthorized
    assert_equal true, @shop.reload.accepting_pickup
  end

  test "an owner can mark an item sold out and back" do
    patch shop_menu_item_url(@shop, @latte),
      params: { menu_item: { is_86ed: true } },
      headers: auth_headers(@owner)

    assert_response :success
    assert_equal true, @latte.reload.is_86ed
    assert_equal true, response.parsed_body.dig("item", "is_86ed")

    patch shop_menu_item_url(@shop, @latte),
      params: { menu_item: { is_86ed: false } },
      headers: auth_headers(@owner)

    assert_response :success
    assert_equal false, @latte.reload.is_86ed
  end

  test "a shop member can mark an item sold out" do
    patch shop_menu_item_url(@shop, @latte),
      params: { menu_item: { is_86ed: true } },
      headers: auth_headers(@member)

    assert_response :success
    assert_equal true, @latte.reload.is_86ed
  end

  test "someone who is not a shop member cannot mark an item sold out" do
    patch shop_menu_item_url(@shop, @latte),
      params: { menu_item: { is_86ed: true } },
      headers: auth_headers(@stranger)

    assert_response :forbidden
    assert_equal false, @latte.reload.is_86ed
  end

  private

  def auth_headers(user)
    { "Authorization" => "Bearer #{JsonWebToken.encode(user_id: user.id)}" }
  end

  def order_params(item)
    {
      order: {
        pickup_type: "asap",
        items: [ { menu_item_id: item.id, quantity: 1, modifier_option_ids: [] } ]
      }
    }
  end

  def open_hour
    Time.find_zone(@shop.timezone).local(2026, 12, 8, 10, 0, 0)
  end

  def assert_no_new_order
    before = TenantScoped.unscoped_for_system { Order.where(shop_id: @shop.id).count }
    yield
    after = TenantScoped.unscoped_for_system { Order.where(shop_id: @shop.id).count }
    assert_equal before, after
  end
end
