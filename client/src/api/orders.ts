import type { CreateOrderInput, LoginInput, LoginResponse, Order, OrderPage, OrderStatus } from '@sudu/shared';
import { request } from './http';

export interface ListParams {
  /** Empty or omitted = every status. */
  statuses?: readonly OrderStatus[];
  cursor?: string | null;
  limit?: number;
}

export const ordersApi = {
  list({ statuses, cursor, limit }: ListParams = {}): Promise<OrderPage> {
    const query = new URLSearchParams();
    if (statuses?.length) query.set('status', statuses.join(','));
    if (cursor) query.set('cursor', cursor);
    if (limit) query.set('limit', String(limit));
    const qs = query.toString();
    return request<OrderPage>(`/orders${qs ? `?${qs}` : ''}`);
  },
  create(input: CreateOrderInput): Promise<Order> {
    return request<Order>('/orders', { method: 'POST', body: input });
  },
  updateStatus(id: number, status: OrderStatus): Promise<Order> {
    return request<Order>(`/orders/${id}`, { method: 'PATCH', body: { status } });
  },
};

export const authApi = {
  login(input: LoginInput): Promise<LoginResponse> {
    return request<LoginResponse>('/auth/login', { method: 'POST', body: input });
  },
};
