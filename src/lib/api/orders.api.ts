import { OrderItem, OrderRecord, OrderStatus, PaymentMethod } from '../../types/marketplace';
import { apiFetch, normalizeDate } from './client';

export async function createOrderWithItems(input: {
  userId: string;
  customerName: string;
  customerPhone: string;
  shippingAddress: string;
  city: string;
  paymentMethod: PaymentMethod;
  senderNumber?: string;
  transactionId?: string;
  paymentScreenshot?: string;
  subtotal: number;
  deliveryFee: number;
  total: number;
  notes?: string;
  items: OrderItem[];
}): Promise<string> {
  const res = await apiFetch<OrderRecord>('/api/orders', {
    method: 'POST',
    body: JSON.stringify({
      customerName: input.customerName,
      customerPhone: input.customerPhone,
      shippingAddress: input.shippingAddress,
      city: input.city,
      paymentMethod: input.paymentMethod,
      senderNumber: input.senderNumber,
      transactionId: input.transactionId,
      paymentScreenshot: input.paymentScreenshot,
      notes: input.notes,
      items: input.items.map((i) => ({ productId: i.productId, quantity: i.quantity })),
    }),
  });
  return res.id;
}

export async function fetchUserOrders(_userId: string): Promise<OrderRecord[]> {
  const list = await apiFetch<OrderRecord[]>('/api/orders');
  return list.map(normalizeDate);
}

export async function fetchOrderItems(orderId: string): Promise<OrderItem[]> {
  return apiFetch<OrderItem[]>(`/api/orders/${encodeURIComponent(orderId)}/items`);
}

export async function fetchAllOrdersAdmin(): Promise<OrderRecord[]> {
  const list = await apiFetch<OrderRecord[]>('/api/orders?all=true');
  return list.map(normalizeDate);
}

export async function cancelOwnOrder(orderId: string): Promise<void> {
  await apiFetch(`/api/orders/${encodeURIComponent(orderId)}`, {
    method: 'PUT',
    body: JSON.stringify({ orderStatus: 'cancelled' }),
  });
}

export async function adminUpdateOrderStatus(
  orderId: string,
  orderStatus: OrderStatus,
  paymentStatus?: string
): Promise<void> {
  await apiFetch(`/api/orders/${encodeURIComponent(orderId)}`, {
    method: 'PUT',
    body: JSON.stringify(paymentStatus ? { orderStatus, paymentStatus } : { orderStatus }),
  });
}
