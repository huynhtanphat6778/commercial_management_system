import type { Cart, Order, Product } from './types';

const baseUrl = (import.meta.env.VITE_FLASK_APP_URL || '').replace(/\/$/, '');

export interface FlaskUser {
  id: number;
  username: string;
  fullName: string;
  role: 'customer' | 'employee' | 'manager';
}

export interface CustomerProfile extends FlaskUser {
  email: string;
  phone: string;
  address: string;
}

export interface FlaskOrder {
  id: number;
  status: string;
  paymentStatus: string;
  paymentMethod: string;
  total: number;
  createdAt: string;
  items: Array<{ name: string; quantity: number }>;
}

export interface FlaskCatalogFilters {
  categories: string[];
  genders: string[];
  sizes: string[];
  colors: string[];
  priceRange: { min: number; max: number };
}

export class FlaskApiError extends Error {
  constructor(message: string, readonly status: number) {
    super(message);
  }
}

let csrfToken = '';

async function getCsrfToken() {
  if (csrfToken) return csrfToken;
  const response = await fetch(`${baseUrl}/api/auth/csrf`, { credentials: 'include' });
  if (!response.ok) throw new Error('Không kết nối được máy chủ đăng nhập Flask.');
  const data = (await response.json()) as { csrfToken: string };
  csrfToken = data.csrfToken;
  return csrfToken;
}

async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  const method = (options.method || 'GET').toUpperCase();
  const headers = new Headers(options.headers);
  if (options.body) headers.set('Content-Type', 'application/json');
  if (!['GET', 'HEAD', 'OPTIONS'].includes(method)) headers.set('X-CSRFToken', await getCsrfToken());
  const response = await fetch(`${baseUrl}${path}`, { ...options, headers, credentials: 'include' });
  const data = (await response.json().catch(() => ({}))) as { message?: string } & T;
  if (!response.ok) throw new FlaskApiError(data.message || 'Yêu cầu không thành công.', response.status);
  return data;
}

export const flaskAuthApi = {
  login: async (username: string, password: string) => {
    const result = await request<{ user: FlaskUser }>('/api/auth/login', { method: 'POST', body: JSON.stringify({ username, password }) });
    csrfToken = '';
    return result;
  },
  register: (username: string, email: string, password: string, confirmPassword: string) =>
    request<{ message: string }>('/api/auth/register', { method: 'POST', body: JSON.stringify({ username, email, password, confirmPassword }) }),
  me: () => request<{ user: FlaskUser }>('/api/auth/me'),
  profile: () => request<{ profile: CustomerProfile }>('/api/customer/profile'),
  saveProfile: (profile: Pick<CustomerProfile, 'fullName' | 'phone' | 'address'>) =>
    request<{ profile: CustomerProfile }>('/api/customer/profile', { method: 'POST', body: JSON.stringify(profile) }),
  orders: () => request<{ orders: FlaskOrder[] }>('/api/customer/orders'),
  catalogFilters: () => request<FlaskCatalogFilters>('/api/catalog/filters'),
  products: (filters: { query?: string; category?: string; priceMin?: number; priceMax?: number }) => {
    const params = new URLSearchParams();
    if (filters.query) params.set('query', filters.query);
    if (filters.category) params.set('category', filters.category);
    if (filters.priceMin !== undefined) params.set('priceMin', String(filters.priceMin));
    if (filters.priceMax !== undefined) params.set('priceMax', String(filters.priceMax));
    return request<{ products: Product[] }>(`/api/catalog/products${params.size ? `?${params}` : ''}`)
      .then(({ products }) => products);
  },
  product: (id: string) => request<{ product: Product }>(`/api/catalog/products/${encodeURIComponent(id)}`)
    .then(({ product }) => product),
  cart: () => request<{ cart: Cart }>('/api/customer/cart').then(({ cart }) => cart),
  addCartItem: (productId: string, quantity = 1) => request<{ cart: Cart }>('/api/customer/cart/items', {
    method: 'POST', body: JSON.stringify({ productId, quantity }),
  }).then(({ cart }) => cart),
  updateCartQuantity: (productId: string, quantity: number) => request<{ cart: Cart }>(`/api/customer/cart/items/${encodeURIComponent(productId)}`, {
    method: 'POST', body: JSON.stringify({ quantity }),
  }).then(({ cart }) => cart),
  checkout: (input: { name: string; phone: string; address: string; paymentMethod: 'COD' | 'ONLINE' }) =>
    request<{ order: Order }>('/api/customer/checkout', { method: 'POST', body: JSON.stringify(input) }).then(({ order }) => order),
  logout: async () => {
    const result = await request<{ message: string }>('/api/auth/logout', { method: 'POST' });
    csrfToken = '';
    return result;
  },
};
