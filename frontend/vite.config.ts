import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

const flaskProxy = { target: 'http://127.0.0.1:5000', changeOrigin: true };
const flaskRoutes = [
  '/api', '/manager', '/employee', '/staff', '/login', '/register', '/logout', '/forgot-password', '/403',
  '/shop', '/product', '/cart', '/checkout', '/orders', '/notifications', '/profile', '/inventory',
  '/inventory-report.csv', '/leave', '/categories', '/coupons', '/users', '/suppliers', '/uploads',
  '/leave-files', '/payment-files', '/static',
];

export default defineConfig({
  plugins: [react()],
  server: {
    host: '127.0.0.1',
    proxy: Object.fromEntries(flaskRoutes.map((route) => [route, { ...flaskProxy }])),
  },
});
