export type PaymentMethod = 'COD' | 'ONLINE';
export type OrderStatus = 'PENDING' | 'PROCESSING' | 'SHIPPED' | 'COMPLETED';

export interface ProductVariant {
  id: string;
  color: string;
  size: string;
  sku: string;
  inStock: boolean;
}

export interface Product {
  id: string;
  name: string;
  category: string;
  price: number;
  originalPrice?: number;
  gender?: 'Nam' | 'Nữ' | 'Unisex';
  description: string;
  artworkColor: string;
  imageUrl?: string;
  images?: string[];
  material?: string;
  care?: string;
  sku?: string;
  tag?: string;
  variants: ProductVariant[];
}

export interface CartLine {
  id: string;
  productId: string;
  productName: string;
  color: string;
  size: string;
  sku: string;
  unitPrice: number;
  quantity: number;
  lineTotal: number;
  imageUrl?: string;
}

export interface Cart {
  items: CartLine[];
  subtotal: number;
  shippingFee: number | null;
  total: number;
}

export interface Order {
  id: string;
  code: string;
  placedAt: string;
  status: OrderStatus;
  paymentMethod: PaymentMethod;
  paymentStatus: string;
  total: number;
  expiresAt: string | null;
  itemSummary: string;
  shippingStatus: string | null;
}

export interface InventoryItem {
  sku: string;
  productName: string;
  variant: string;
  onHand: number;
  reserved: number;
  available: number;
  stockStatus: string;
}

export interface AdminMetrics {
  ordersToday: number;
  activeReservations: number;
  lowStockCount: number;
  netRevenue: number;
  cogs: number;
  grossProfit: number;
}

export interface PurchaseOrder {
  code: string;
  supplier: string;
  receivedAt: string;
  status: string;
  total: number;
}

export interface ReportProduct {
  name: string;
  units: number;
  netRevenue: number;
  sharePercent: number;
}

export interface BusinessReport {
  periodLabel: string;
  netRevenue: number;
  cogs: number;
  grossProfit: number;
  products: ReportProduct[];
}

export interface PosSession {
  status: 'OPEN' | 'CLOSED';
  openedAt: string | null;
  openingCash: number | null;
}

export interface PosProduct {
  productId: string;
  name: string;
  sku: string;
  variant: string;
  price: number;
  stockLabel: string;
  imageUrl?: string;
}

export interface PosCartLine extends PosProduct {
  quantity: number;
  lineTotal: number;
}

export interface PosCart {
  items: PosCartLine[];
  total: number;
}

export interface PosReceipt {
  code: string;
  paidAt: string;
  paymentMethod: 'CASH';
  total: number;
}

export interface StaffProfile {
  displayName: string;
  role: 'Administrator' | 'Manager' | 'Sales Staff' | 'Warehouse Staff';
}

export type LookPieceKind = 'top' | 'bottom' | 'dress' | 'outerwear' | 'accessory' | 'shoes';

export interface LookVariant {
  id: string;
  label: string;
  inStock: boolean;
}

export interface LookPiece {
  id: string;
  productId: string;
  name: string;
  category: string;
  kind: LookPieceKind;
  price: number;
  artworkColor: string;
  imageUrl?: string;
  variants: LookVariant[];
  pin: { left: number; top: number };
}

export interface LookbookLook {
  id: string;
  name: string;
  subtitle: string;
  description: string;
  sceneColor: string;
  figureTone: string;
  topTone: string;
  bottomTone: string;
  accentTone: string;
  pieceCount: number;
  totalPrice: number;
  pieces: LookPiece[];
  imageUrl?: string;
  modelName?: string;
  tags?: string[];
}

export interface StylingBagItem {
  id: string;
  lookName: string;
  productName: string;
  variantLabel: string;
  price: number;
  artworkColor: string;
  quantity: number;
  imageUrl?: string;
}

export interface StylingBag {
  items: StylingBagItem[];
  itemCount: number;
  total: number;
}
