'use server'

import { apiGet } from '@/lib/api/server'
import type { Order, OrderItem, OrderItemModifier, YourUsual, UsualOrder } from '@/types'

function tokenQuery(accessToken?: string) {
  return accessToken ? `?token=${encodeURIComponent(accessToken)}` : ''
}

function tokenHeaders(accessToken?: string): HeadersInit | undefined {
  return accessToken ? { 'X-Order-Token': accessToken } : undefined
}

export async function getOrderById(id: string, accessToken?: string): Promise<Order | null> {
  try {
    const data = await apiGet<{ order: Order }>(
      `/public/orders/${id}${tokenQuery(accessToken)}`,
      false,
      tokenHeaders(accessToken)
    )
    return data.order
  } catch {
    return null
  }
}

export async function getPublicOrderView(
  id: string,
  accessToken?: string
): Promise<{
  order: Order & { items: (OrderItem & { modifiers: OrderItemModifier[] })[] }
  vapidPublicKey: string | null
} | null> {
  try {
    const data = await apiGet<{
      order: Order & { items: (OrderItem & { modifiers: OrderItemModifier[] })[] }
      push?: { vapid_public_key: string | null }
    }>(`/public/orders/${id}${tokenQuery(accessToken)}`, false, tokenHeaders(accessToken))
    return {
      order: data.order,
      vapidPublicKey: data.push?.vapid_public_key ?? null,
    }
  } catch {
    return null
  }
}

export async function getOrderWithItems(
  id: string,
  accessToken?: string
): Promise<(Order & { items: (OrderItem & { modifiers: OrderItemModifier[] })[] }) | null> {
  try {
    const data = await apiGet<{
      order: Order & { items: (OrderItem & { modifiers: OrderItemModifier[] })[] }
    }>(`/public/orders/${id}${tokenQuery(accessToken)}`, false, tokenHeaders(accessToken))
    return data.order
  } catch {
    return null
  }
}

export async function getYourUsual(shopId: string): Promise<YourUsual | null> {
  try {
    return await apiGet<YourUsual>(`/shops/${shopId}/orders/your_usual`)
  } catch {
    return null
  }
}

export async function getUsualOrder(shopId: string): Promise<UsualOrder | null> {
  try {
    const data = await apiGet<{ usual_order: UsualOrder | null }>(`/shops/${shopId}/orders/usual`)
    return data.usual_order
  } catch {
    return null
  }
}

export async function getKitchenBoard(shopId: string): Promise<{
  orders: Order[]
  sync: {
    server_time: string
    poll_interval_ms: number
    retry_delays_ms: number[]
    vapid_public_key: string | null
  } | null
}> {
  try {
    const data = await apiGet<{
      orders: Order[]
      sync: {
        server_time: string
        poll_interval_ms: number
        retry_delays_ms: number[]
        vapid_public_key: string | null
      }
    }>(`/shops/${shopId}/orders?view=kitchen`)
    return { orders: data.orders ?? [], sync: data.sync ?? null }
  } catch {
    return { orders: [], sync: null }
  }
}

export async function getShopOrders(shopId: string, status?: string): Promise<Order[]> {
  try {
    const query = status ? `?status=${encodeURIComponent(status)}` : ''
    const data = await apiGet<{ orders: Order[] }>(`/shops/${shopId}/orders${query}`)
    return data.orders
  } catch {
    return []
  }
}
