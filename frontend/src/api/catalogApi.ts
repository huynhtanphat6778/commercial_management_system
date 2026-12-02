import { flaskAuthApi } from './flaskAuthApi';

export const catalogApi = {
  getCatalogFilters: () => flaskAuthApi.catalogFilters(),
  getProducts: (filters: {
    query?: string;
    category?: string;
    gender?: string;
    size?: string;
    color?: string;
    priceMin?: number;
    priceMax?: number;
  }) => flaskAuthApi.products(filters),
  getProduct: (productId: string) => flaskAuthApi.product(productId),
};
