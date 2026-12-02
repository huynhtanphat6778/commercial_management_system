import type {
  AdminMetrics,
  BusinessReport,
  Cart,
  InventoryItem,
  LookbookLook,
  LookPiece,
  LookPieceKind,
  Order,
  PaymentMethod,
  PosCart,
  PosProduct,
  PosReceipt,
  PosSession,
  Product,
  ProductVariant,
  PurchaseOrder,
  StaffProfile,
  StylingBag,
  StylingBagItem,
} from './types';
import { catalogProducts } from './catalogProducts';

const baseProducts: Product[] = [
  {
    id: 'p-atelier-shirt',
    name: 'Sơ mi Linen Nắng',
    category: 'Áo',
    gender: 'Unisex',
    price: 890000,
    originalPrice: 1050000,
    description:
      "Phom áo thoáng nhẹ, đường may tối giản và chất linen mềm dệt tự nhiên dành cho những ngày nắng dịu. Thấm hút tốt, tạo cảm giác an yên cả ngày.",
    artworkColor: '#C8B29B',
    imageUrl: 'https://images.unsplash.com/photo-1598033129183-c4f50c736f10?auto=format&fit=crop&w=800&q=80',
    images: [
      'https://images.unsplash.com/photo-1598033129183-c4f50c736f10?auto=format&fit=crop&w=800&q=80',
      'https://images.unsplash.com/photo-1602810318383-e386cc2a3ccf?auto=format&fit=crop&w=800&q=80',
    ],
    material: '100% French Linen hữu cơ mềm tự nhiên',
    care: "Giặt tay hoặc giặt máy chế độ nhẹ với nước lạnh. Phơi trong bóng râm, ủi ẩm.",
    sku: 'LN-WH-01',
    tag: 'BÁN CHẠY',
    variants: [
      { id: 'v-linen-white-s', color: 'Trắng ngà', size: 'S', sku: 'LN-WH-S', inStock: true },
      { id: 'v-linen-white-m', color: 'Trắng ngà', size: 'M', sku: 'LN-WH-M', inStock: true },
      { id: 'v-linen-olive-m', color: 'Olive', size: 'M', sku: 'LN-OL-M', inStock: false },
      { id: 'v-linen-olive-l', color: 'Olive', size: 'L', sku: 'LN-OL-L', inStock: true },
    ],
  },
  {
    id: 'p-midi-dress',
    name: 'Đầm Midi Thềm Nắng',
    category: 'Đầm',
    gender: 'Nữ',
    price: 1290000,
    originalPrice: 1450000,
    description:
      "Đầm midi chuyển động mềm mại với điểm nhấn thắt lưng nhẹ. Có thể mặc đi làm, dạo phố cuối tuần hoặc những chuyến đi xa thong thả.",
    artworkColor: '#E9DFD2',
    imageUrl: 'https://images.unsplash.com/photo-1595777457583-95e059d581b8?auto=format&fit=crop&w=800&q=80',
    images: [
      'https://images.unsplash.com/photo-1595777457583-95e059d581b8?auto=format&fit=crop&w=800&q=80',
      'https://images.unsplash.com/photo-1572804013309-59a88b7e92f1?auto=format&fit=crop&w=800&q=80',
    ],
    material: "85% Rayon Linen, 15% Cotton dệt nổi vi sợi",
    care: 'Giặt khô hoặc giặt tay nhẹ nhàng. Tránh vắt xoắn mạnh.',
    sku: 'MD-SA-02',
    tag: "MỚI",
    variants: [
      { id: 'v-midi-sand-s', color: 'Cát', size: 'S', sku: 'MD-SA-S', inStock: true },
      { id: 'v-midi-sand-m', color: 'Cát', size: 'M', sku: 'MD-SA-M', inStock: true },
      { id: 'v-midi-ink-m', color: 'Nâu sẫm', size: 'M', sku: 'MD-IN-M', inStock: false },
    ],
  },
  {
    id: 'p-tailored-trousers',
    name: 'Quần Ống Suông Lành',
    category: 'Quần',
    gender: 'Unisex',
    price: 1090000,
    description:
      "Cạp cao vừa vặn, ly quần ép nhẹ cùng ống suông thanh lịch. Dễ phối cùng áo sơ mi, áo thun gân hoặc áo khoác giao mùa.",
    artworkColor: '#F7F5F0',
    imageUrl: 'https://images.unsplash.com/photo-1594633312681-425c7b97ccd1?auto=format&fit=crop&w=800&q=80',
    images: [
      'https://images.unsplash.com/photo-1594633312681-425c7b97ccd1?auto=format&fit=crop&w=800&q=80',
      'https://images.unsplash.com/photo-1509551388413-e18d0ac5d495?auto=format&fit=crop&w=800&q=80',
    ],
    material: "Tencel pha Cotton Nhật Bản thoáng mát, đứng phom",
    care: "Giặt máy chế độ thường, sấy nhiệt độ thấp hoặc phơi thẳng.",
    sku: 'TR-ST-03',
    variants: [
      { id: 'v-trouser-stone-s', color: 'Đá', size: 'S', sku: 'TR-ST-S', inStock: true },
      { id: 'v-trouser-stone-m', color: 'Đá', size: 'M', sku: 'TR-ST-M', inStock: true },
      { id: 'v-trouser-stone-l', color: 'Đá', size: 'L', sku: 'TR-ST-L', inStock: false },
    ],
  },
  {
    id: 'p-overshirt',
    name: 'Áo Khoác Nhẹ Sương',
    category: 'Áo khoác',
    gender: 'Unisex',
    price: 1590000,
    originalPrice: 1850000,
    description:
      "Lớp áo khoác mỏng với sắc nâu đất trầm ấm, hoàn thiện hoàn hảo cho những ngày giao mùa và sáng sớm se lạnh.",
    artworkColor: '#A4866B',
    imageUrl: 'https://images.unsplash.com/photo-1544441893-675973e31985?auto=format&fit=crop&w=800&q=80',
    images: [
      'https://images.unsplash.com/photo-1544441893-675973e31985?auto=format&fit=crop&w=800&q=80',
    ],
    material: "Cotton Twill hữu cơ phủ sáp thực vật nhẹ chống bám bụi",
    care: "Giặt bằng nước mát, phơi nơi thoáng gió tránh ánh nắng gắt.",
    sku: 'OS-FR-04',
    tag: 'ĐẶC TRƯNG',
    variants: [
      { id: 'v-overshirt-forest-m', color: "Rêu đất", size: 'M', sku: 'OS-FR-M', inStock: true },
      { id: 'v-overshirt-forest-l', color: "Rêu đất", size: 'L', sku: 'OS-FR-L', inStock: true },
    ],
  },
  {
    id: 'p-rib-tee',
    name: 'Áo Thun Gân Lành',
    category: 'Áo',
    gender: 'Unisex',
    price: 590000,
    description:
      "Chất dệt gân mềm xốp ôm nhẹ cơ thể nhưng không gò bó. Gam màu ấm trung tính tôn da, độ bền cao qua nhiều lần giặt.",
    artworkColor: '#E9DFD2',
    imageUrl: 'https://images.unsplash.com/photo-1521572267360-ee0c2909d518?auto=format&fit=crop&w=800&q=80',
    material: '100% Combed Cotton sợi dài 40s',
    care: "Giặt máy với quần áo cùng màu, không dùng chất tẩy.",
    sku: 'RT-CR-05',
    variants: [
      { id: 'v-rib-cream-s', color: 'Nâu sữa', size: 'S', sku: 'RT-CR-S', inStock: true },
      { id: 'v-rib-cream-m', color: 'Nâu sữa', size: 'M', sku: 'RT-CR-M', inStock: true },
      { id: 'v-rib-cream-l', color: 'Nâu sữa', size: 'L', sku: 'RT-CR-L', inStock: true },
    ],
  },
  {
    id: 'p-linen-blazer',
    name: "Áo Khoác Blazer Linen Dịu",
    category: 'Áo khoác',
    gender: 'Nữ',
    price: 1890000,
    originalPrice: 2200000,
    description:
      "Thiết kế áo vest dáng suông mềm với cấu trúc không đệm vai gò bó. Mang lại vẻ ngoài chỉn chu nhưng phóng khoáng tự nhiên.",
    artworkColor: '#C8B29B',
    imageUrl: 'https://images.unsplash.com/photo-1591047139829-d91aecb6caea?auto=format&fit=crop&w=800&q=80',
    material: "Linen tự nhiên dệt thô cao cấp kết hợp lót lụa tơ tằm",
    care: 'Giặt khô chuyên dụng.',
    sku: 'BL-BE-06',
    tag: "KHUYÊN DÙNG",
    variants: [
      { id: 'v-blazer-beige-s', color: 'Be pastel', size: 'S', sku: 'BL-BE-S', inStock: true },
      { id: 'v-blazer-beige-m', color: 'Be pastel', size: 'M', sku: 'BL-BE-M', inStock: true },
    ],
  },
  {
    id: 'p-pleated-skirt',
    name: "Chân Váy Xếp Ly Dịu Dàng",
    category: 'Đầm',
    gender: 'Nữ',
    price: 950000,
    description:
      "Những nếp ly nhỏ dập tỉ mỉ, độ rủ tự nhiên chuyển động theo từng bước chân. Cạp chun co giãn nhẹ phía sau thoải mái tuyệt đối.",
    artworkColor: '#F7F5F0',
    imageUrl: 'https://images.unsplash.com/photo-1583496661160-fb5886a0aaaa?auto=format&fit=crop&w=800&q=80',
    material: "Voan cát dệt mịn có lớp lót Habotai cao cấp",
    care: 'Giặt tay nhẹ nhàng, phơi phẳng không vắt.',
    sku: 'SK-PL-07',
    variants: [
      { id: 'v-skirt-sand-s', color: 'Cát kem', size: 'S', sku: 'SK-SA-S', inStock: true },
      { id: 'v-skirt-sand-m', color: 'Cát kem', size: 'M', sku: 'SK-SA-M', inStock: true },
    ],
  },
  {
    id: 'p-knit-vest',
    name: "Áo Ghi Lê Len Dệt Kim",
    category: 'Áo',
    gender: 'Unisex',
    price: 790000,
    description:
      "Chiếc ghi lê cổ V mềm mại dùng để phối layer cùng sơ mi hoặc áo thun. Thớ len ấm áp, không gây ngứa hay bí bách.",
    artworkColor: '#A4866B',
    imageUrl: 'https://images.unsplash.com/photo-1618354691373-d851c5c3a990?auto=format&fit=crop&w=800&q=80',
    material: 'Merino Wool pha sợi bông hữu cơ',
    care: "Giặt tay với nước lạnh và dầu gội đầu dịu nhẹ.",
    sku: 'VT-BR-08',
    variants: [
      { id: 'v-vest-brown-m', color: "Nâu đất", size: 'M', sku: 'VT-BR-M', inStock: true },
      { id: 'v-vest-brown-l', color: "Nâu đất", size: 'L', sku: 'VT-BR-L', inStock: true },
    ],
  },
  {
    id: 'p-relaxed-chino',
    name: "Quần Chino Ống Rộng",
    category: 'Quần',
    gender: 'Nam',
    price: 1150000,
    description:
      "Phom dáng quần Nhật Bản kinh điển, đũng thụng nhẹ và ống suông rộng thoải mái. Gam màu nâu trầm dễ tính cho mọi hoàn cảnh.",
    artworkColor: '#3D3935',
    imageUrl: 'https://images.unsplash.com/photo-1624378439575-d8705ad7ae80?auto=format&fit=crop&w=800&q=80',
    material: 'Cotton Canvas chải kỹ 100%',
    care: "Giặt máy bình thường, ủi nhiệt độ vừa.",
    sku: 'CH-BK-09',
    variants: [
      { id: 'v-chino-mocha-m', color: "Nâu đậm", size: 'M', sku: 'CH-MC-M', inStock: true },
      { id: 'v-chino-mocha-l', color: "Nâu đậm", size: 'L', sku: 'CH-MC-L', inStock: true },
    ],
  },
  {
    id: 'p-silk-scarf',
    name: "Khăn Lụa Màu Cát",
    category: "Phụ kiện",
    gender: 'Unisex',
    price: 390000,
    description: "Khăn lụa mỏng nhẹ, sắc cát tự nhiên.",
    imageUrl: "https://images.unsplash.com/photo-1601924994987-69e26d50dc26?auto=format&fit=crop&w=800&q=80",
    material: "100% Lụa tơ tằm",
    care: "Giặt tay nhẹ nhàng với nước lạnh.",
    artworkColor: "#C8B29B",
    sku: "SC-SA-01",
    variants: [
      { id: "v-scarf-one", color: "Cát", size: "Một cỡ", sku: "SC-SA-OS", inStock: true },
    ],
  },
  {
    id: "p-tote-natural",
    name: "Túi Tote Vải Mộc",
    category: "Phụ kiện",
    gender: "Unisex",
    price: 490000,
    artworkColor: "#E9DFD2",
    description: "Túi tote canvas dệt dày bền bỉ cho mỗi ngày.",
    imageUrl: 'https://images.unsplash.com/photo-1544816155-12df9643f363?auto=format&fit=crop&w=800&q=80',
    material: "Vải mộc Cotton dệt dày 12oz",
    care: 'Giặt tay nhẹ nhàng xà phòng trung tính.',
    sku: 'TT-NT-12',
    variants: [
      { id: 'v-tote-one', color: "Kem mộc", size: "Một cỡ", sku: 'TT-NT-OS', inStock: true },
    ],
  },
];

const products: Product[] = catalogProducts;

const inventory: InventoryItem[] = [
  { sku: 'LN-WH-S', productName: 'Sơ mi Linen Nắng', variant: 'Trắng ngà / S', onHand: 18, reserved: 2, available: 16, stockStatus: 'Đang bán' },
  { sku: 'LN-WH-M', productName: 'Sơ mi Linen Nắng', variant: 'Trắng ngà / M', onHand: 8, reserved: 1, available: 7, stockStatus: 'Sắp hết' },
  { sku: 'LN-OL-M', productName: 'Sơ mi Linen Nắng', variant: 'Olive / M', onHand: 0, reserved: 0, available: 0, stockStatus: 'Hết hàng' },
  { sku: 'MD-SA-M', productName: 'Đầm Midi Thềm Nắng', variant: 'Cát / M', onHand: 12, reserved: 3, available: 9, stockStatus: 'Đang bán' },
  { sku: 'TR-ST-M', productName: 'Quần Ống Suông Lành', variant: 'Đá / M', onHand: 15, reserved: 0, available: 15, stockStatus: 'Đang bán' },
  { sku: 'OS-FR-M', productName: 'Áo Khoác Nhẹ Sương', variant: "Rêu đất / M", onHand: 6, reserved: 1, available: 5, stockStatus: 'Sắp hết' },
  { sku: 'RT-CR-M', productName: 'Áo Thun Gân Lành', variant: 'Nâu sữa / M', onHand: 24, reserved: 2, available: 22, stockStatus: 'Đang bán' },
  { sku: 'BL-BE-S', productName: 'Áo Khoác Blazer Linen', variant: 'Be pastel / S', onHand: 7, reserved: 0, available: 7, stockStatus: 'Sắp hết' },
  { sku: 'LF-BR-38', productName: 'Giày Mọi Da Mềm', variant: 'Nâu da / 38', onHand: 10, reserved: 1, available: 9, stockStatus: 'Đang bán' },
];

const adminMetrics: AdminMetrics = {
  ordersToday: 28,
  activeReservations: 3,
  lowStockCount: 3,
  netRevenue: 34850000,
  cogs: 16200000,
  grossProfit: 18650000,
};

const businessReport: BusinessReport = {
  periodLabel: "01–30 tháng 11, 2026",
  netRevenue: 34850000,
  cogs: 16200000,
  grossProfit: 18650000,
  products: [
    { name: 'Sơ mi Linen Nắng', units: 52, netRevenue: 14260000, sharePercent: 86 },
    { name: 'Đầm Midi Thềm Nắng', units: 32, netRevenue: 11450000, sharePercent: 68 },
    { name: 'Quần Ống Suông Lành', units: 28, netRevenue: 9140000, sharePercent: 54 },
  ],
};

const purchaseOrders: PurchaseOrder[] = [
  { code: 'PO-2026-031', supplier: "Xưởng May An Nhiên", receivedAt: '19/11/2026', status: "Đã nhận đủ", total: 12800000 },
  { code: 'PO-2026-030', supplier: 'Vải Lành Nhiên', receivedAt: '16/11/2026', status: 'Đang nhận', total: 8450000 },
  { code: 'PO-2026-029', supplier: "Xưởng May An Nhiên", receivedAt: '12/11/2026', status: "Đã nhận đủ", total: 15600000 },
];

const staffProfile: StaffProfile = {
  displayName: 'Minh Anh',
  role: 'Administrator',
};

const orders: Order[] = [
  {
    id: 'o-1',
    code: 'MO-2601128',
    placedAt: '20/11/2026 · 14:32',
    status: 'PROCESSING',
    paymentMethod: 'COD',
    paymentStatus: 'Chưa thanh toán',
    total: 2180000,
    expiresAt: null,
    itemSummary: "Sơ mi Linen Nắng × 1 · Đầm Midi Thềm Nắng × 1",
    shippingStatus: "Đang đóng gói",
  },
  {
    id: 'o-2',
    code: 'MO-2601096',
    placedAt: '12/11/2026 · 09:18',
    status: 'COMPLETED',
    paymentMethod: 'ONLINE',
    paymentStatus: 'Đã thanh toán',
    total: 1090000,
    expiresAt: null,
    itemSummary: "Quần Ống Suông Lành × 1",
    shippingStatus: 'Đã giao thành công',
  },
  {
    id: 'o-3',
    code: 'MO-2601054',
    placedAt: '08/11/2026 · 16:45',
    status: 'COMPLETED',
    paymentMethod: 'COD',
    paymentStatus: 'Đã thanh toán',
    total: 1890000,
    expiresAt: null,
    itemSummary: "Áo Khoác Blazer Linen Dịu × 1",
    shippingStatus: 'Đã giao thành công',
  },
];

let cart: Cart = {
  items: [],
  subtotal: 0,
  shippingFee: null,
  total: 0,
};
let posSession: PosSession = {
  status: 'OPEN',
  openedAt: '2026-11-21T01:00:00.000Z',
  openingCash: 2000000,
};

const posProducts: PosProduct[] = [
  { productId: 'p-atelier-shirt', name: 'Sơ mi Linen Nắng', sku: 'LN-WH-S', variant: 'Trắng ngà / S', price: 890000, stockLabel: 'Còn 16 (OnHand 18)' },
  { productId: 'p-atelier-shirt', name: 'Sơ mi Linen Nắng', sku: 'LN-WH-M', variant: 'Trắng ngà / M', price: 890000, stockLabel: 'Còn 7 (OnHand 8)' },
  { productId: 'p-midi-dress', name: 'Đầm Midi Thềm Nắng', sku: 'MD-SA-M', variant: 'Cát / M', price: 1290000, stockLabel: 'Còn 9 (OnHand 12)' },
  { productId: 'p-tailored-trousers', name: 'Quần Ống Suông Lành', sku: 'TR-ST-M', variant: 'Đá / M', price: 1090000, stockLabel: 'Còn 15 (OnHand 15)' },
  { productId: 'p-overshirt', name: 'Áo Khoác Nhẹ Sương', sku: 'OS-FR-M', variant: "Rêu đất / M", price: 1590000, stockLabel: 'Còn 5 (OnHand 6)' },
  { productId: 'p-rib-tee', name: 'Áo Thun Gân Lành', sku: 'RT-CR-M', variant: 'Nâu sữa / M', price: 590000, stockLabel: 'Còn 22 (OnHand 24)' },
  { productId: 'p-soft-loafer', name: 'Giày Mọi Da Mềm', sku: 'LF-BR-38', variant: 'Nâu da / 38', price: 1290000, stockLabel: 'Còn 9 (OnHand 10)' },
  { productId: 'p-silk-scarf', name: "Khăn Lụa Màu Cát", sku: 'SC-SA-OS', variant: "Cát / Một cỡ", price: 390000, stockLabel: 'Còn 14 (OnHand 14)' },
];

let posCart: PosCart = {
  items: [],
  total: 0,
};

let orderSequence = 1;
let receiptSequence = 48;

function lookPiece(
  id: string,
  productId: string,
  name: string,
  category: string,
  kind: LookPieceKind,
  price: number,
  artworkColor: string,
  colorName: string,
  sizes: string[],
  pin: { left: number; top: number },
  outOfStockSizes: string[] = [],
  imageUrl?: string,
): LookPiece {
  return {
    id,
    productId,
    name,
    category,
    kind,
    price,
    artworkColor,
    imageUrl,
    pin,
    variants: sizes.map((size) => ({
      id: `${id}-${size.toLowerCase()}`,
      label: `${colorName} / ${size}`,
      inStock: !outOfStockSizes.includes(size),
    })),
  };
}

const lookbook: LookbookLook[] = [
  {
    id: "look-01",
    name: "Nắng Sớm Phố Cổ",
    subtitle: "Linen nhẹ tênh cho buổi sáng dạo phố",
    description: "Sự kết hợp giữa sơ mi linen trắng ngà và quần ống suông sắc đá.",
    imageUrl: "https://images.unsplash.com/photo-1515886657613-9f3515b0c78f?auto=format&fit=crop&w=800&q=80",
    modelName: "Linh Chi",
    tags: ["Linen", "Công sở"],
    sceneColor: "#F7F5F0",
    figureTone: "#D4B59E",
    topTone: "#F2EDE4",
    bottomTone: "#B8B0A4",
    accentTone: "#A4866B",
    pieceCount: 2,
    totalPrice: 598000,
    pieces: [
      lookPiece("l01-shirt", "p-atelier-shirt", "Áo khoác Bomber Kem", "Áo khoác", "top", 199000, "#F2EDE4", "Kem", ["S", "M", "L"], { left: 48, top: 34 }, [], "/assets/products/jacket-cream-cutout.png"),
      lookPiece("l01-trousers", "p-tailored-trousers", "Quần Jeans Trẻ Trung", "Quần", "bottom", 399000, "#B8B0A4", "Xanh denim", ["S", "M", "L"], { left: 52, top: 64 }, [], "/assets/products/jeans-blue-cutout.png"),
    ],
  },
  {
    id: "look-09",
    name: "Chiều Tĩnh Lặng",
    subtitle: "Áo blouse navy phối quần trắng",
    description: "Phom dáng thanh lịch với một áo và một quần.",
    imageUrl: "/assets/products/blouse-navy-cutout.png",
    modelName: "Minh Thư",
    sceneColor: '#F7F5F0',
    figureTone: '#B58C73',
    topTone: '#C8B29B',
    bottomTone: '#E9E5DB',
    accentTone: '#3D3935',
    pieceCount: 2,
    totalPrice: 598000,
    pieces: [
      lookPiece('l09-dress', 'p-midi-dress', 'Áo Blouse Navy', 'Áo', 'top', 199000, '#24364A', 'Navy', ['S', 'M', 'L'], { left: 50, top: 42 }, [], '/assets/products/blouse-navy-cutout.png'),
      lookPiece('l09-trousers', 'p-tailored-trousers', 'Quần Tây Trắng', 'Quần', 'bottom', 399000, '#E9E5DB', 'Trắng', ['36', '37', '38', '39'], { left: 53, top: 86 }, [], '/assets/products/trousers-white-cutout.png'),
    ],
  },
  {
    id: "look-02",
    name: "Dạo Phố Dịu Nắng",
    subtitle: "Áo khoác rêu phối quần denim",
    description: "Một combo áo và quần dễ mặc cho dạo phố.",
    imageUrl: "/assets/products/jacket-green-cutout.png",
    modelName: "Minh An",
    sceneColor: "#F7F5F0",
    figureTone: "#C8B29B",
    topTone: "#A4866B",
    bottomTone: "#6D7E91",
    accentTone: "#A4866B",
    pieceCount: 2,
    totalPrice: 598000,
    pieces: [
      lookPiece("l02-jacket", "p-overshirt", "Áo Khoác Rêu", "Áo khoác", "top", 199000, "#A4866B", "Rêu", ["S", "M", "L"], { left: 48, top: 34 }, [], "/assets/products/jacket-green-cutout.png"),
      lookPiece("l02-jeans", "p-relaxed-chino", "Quần Jeans Xanh", "Quần", "bottom", 399000, "#6D7E91", "Xanh denim", ["S", "M", "L"], { left: 52, top: 64 }, [], "/assets/products/jeans-blue-cutout.png"),
    ],
  },
  {
    id: "look-03",
    name: "Góc Trà Chiều",
    subtitle: "Áo sơ mi kẻ phối chân váy",
    description: "Áo và váy tạo cảm giác ấm áp, thanh lịch.",
    imageUrl: "/assets/products/shirt-plaid-cutout.png",
    modelName: "Lan Khuê",
    sceneColor: "#F7F5F0",
    figureTone: "#C8B29B",
    topTone: "#8B6F5A",
    bottomTone: "#7A604A",
    accentTone: "#A4866B",
    pieceCount: 2,
    totalPrice: 598000,
    pieces: [
      lookPiece("l03-shirt", "p-rib-tee", "Áo Sơ Mi Kẻ", "Áo", "top", 199000, "#8B6F5A", "Nâu kẻ", ["S", "M", "L"], { left: 48, top: 34 }, [], "/assets/products/shirt-plaid-cutout.png"),
      lookPiece("l03-skirt", "p-pleated-skirt", "Chân Váy Nâu", "Quần", "bottom", 399000, "#7A604A", "Nâu", ["S", "M", "L"], { left: 52, top: 64 }, [], "/assets/products/skirt-brown-cutout.png"),
    ],
  },
  {
    id: "look-04",
    name: "Cuộc Hẹn Sáng",
    subtitle: "Áo blouse navy phối quần trắng",
    description: "Phối 1 áo và 1 quần cho ngày làm việc thanh nhã.",
    imageUrl: "/assets/products/blouse-navy-cutout.png",
    modelName: "Hà My",
    sceneColor: "#F7F5F0",
    figureTone: "#D4B59E",
    topTone: "#24364A",
    bottomTone: "#E9E5DB",
    accentTone: "#A4866B",
    pieceCount: 2,
    totalPrice: 598000,
    pieces: [
      lookPiece("l04-blouse", "p-midi-dress", "Áo Blouse Navy", "Áo", "top", 199000, "#24364A", "Navy", ["S", "M", "L"], { left: 48, top: 34 }, [], "/assets/products/blouse-navy-cutout.png"),
      lookPiece("l04-trousers", "p-tailored-trousers", "Quần Tây Trắng", "Quần", "bottom", 399000, "#E9E5DB", "Trắng", ["36", "37", "38", "39"], { left: 52, top: 64 }, [], "/assets/products/trousers-white-cutout.png"),
    ],
  },
  {
    id: "look-05",
    name: "Màu Cát Cuối Tuần",
    subtitle: "Áo jacket be phối quần denim",
    description: "Một combo nhẹ nhàng, thoải mái cho cuối tuần.",
    imageUrl: "/assets/products/jacket-beige-cutout.png",
    modelName: "Thảo Vy",
    sceneColor: "#F7F5F0",
    figureTone: "#C8B29B",
    topTone: "#C9B79D",
    bottomTone: "#6D7E91",
    accentTone: "#A4866B",
    pieceCount: 2,
    totalPrice: 598000,
    pieces: [
      lookPiece("l05-jacket", "p-linen-blazer", "Áo Jacket Be", "Áo khoác", "top", 199000, "#C9B79D", "Be", ["S", "M", "L"], { left: 48, top: 34 }, [], "/assets/products/jacket-beige-cutout.png"),
      lookPiece("l05-jeans", "p-relaxed-chino", "Quần Jeans Xanh", "Quần", "bottom", 399000, "#6D7E91", "Xanh denim", ["S", "M", "L"], { left: 52, top: 64 }, [], "/assets/products/jeans-blue-cutout.png"),
    ],
  },
  {
    id: "look-06",
    name: "Ngày Mát Xanh",
    subtitle: "Áo bomber kem phối quần trắng",
    description: "Tông kem và trắng mang cảm giác sáng, sạch.",
    imageUrl: "/assets/products/jacket-cream-cutout.png",
    modelName: "Gia Hân",
    sceneColor: "#F7F5F0",
    figureTone: "#D4B59E",
    topTone: "#EDE8DA",
    bottomTone: "#E9E5DB",
    accentTone: "#A4866B",
    pieceCount: 2,
    totalPrice: 598000,
    pieces: [
      lookPiece("l06-jacket", "p-atelier-shirt", "Áo Bomber Kem", "Áo khoác", "top", 199000, "#EDE8DA", "Kem", ["S", "M", "L"], { left: 48, top: 34 }, [], "/assets/products/jacket-cream-cutout.png"),
      lookPiece("l06-trousers", "p-tailored-trousers", "Quần Tây Trắng", "Quần", "bottom", 399000, "#E9E5DB", "Trắng", ["S", "M", "L"], { left: 52, top: 64 }, [], "/assets/products/trousers-white-cutout.png"),
    ],
  },
];

let stylingBag: StylingBag = {
  items: [],
  itemCount: 0,
  total: 0,
};

function respond<T>(payload: T, delay = 100): Promise<T> {
  return new Promise((resolve) => {
    window.setTimeout(() => resolve(payload), delay);
  });
}

function makeStylingBagItem(look: LookbookLook, piece: LookPiece, variantId: string): StylingBagItem {
  const variant = piece.variants.find((entry) => entry.id === variantId);
  if (!variant) throw new Error('Vui lòng chọn màu và kích cỡ.');
  if (!variant.inStock) throw new Error('Món bạn chọn tạm hết hàng.');
  return {
    id: `${piece.id}-${variant.id}`,
    lookName: look.name,
    productName: piece.name,
    variantLabel: variant.label,
    price: piece.price,
    artworkColor: piece.artworkColor,
    quantity: 1,
    imageUrl: piece.imageUrl,
  };
}

function updateStylingBag(additions: StylingBagItem[]): Promise<StylingBag> {
  const map = new Map<string, StylingBagItem>();
  for (const item of stylingBag.items) {
    map.set(item.id, { ...item });
  }
  for (const item of additions) {
    const existing = map.get(item.id);
    if (existing) {
      existing.quantity += item.quantity;
    } else {
      map.set(item.id, item);
    }
  }
  const items = Array.from(map.values());
  stylingBag = {
    items,
    itemCount: items.reduce((sum, item) => sum + item.quantity, 0),
    total: items.reduce((sum, item) => sum + item.price * item.quantity, 0),
  };
  return respond(stylingBag);
}

export const api = {
  getCatalogFilters: () => respond({
    categories: ['Tất cả', ...new Set(products.map((product) => product.category))],
    genders: ['Tất cả', 'Nam', 'Nữ', 'Unisex'],
    sizes: [...new Set(products.flatMap((product) => product.variants.map((variant) => variant.size)))],
    colors: [...new Set(products.flatMap((product) => product.variants.map((variant) => variant.color)))],
    priceRange: {
      min: Math.min(...products.map((product) => product.price)),
      max: Math.max(...products.map((product) => product.price)),
    },
  }),

  getProducts: (filters?: {
    query?: string;
    category?: string;
    gender?: string;
    size?: string;
    color?: string;
    priceMin?: number;
    priceMax?: number;
  }) => {
    let list = [...products];
    if (!filters) return respond(list);

    if (filters.query) {
      const q = filters.query.trim().toLocaleLowerCase('vi');
      list = list.filter((p) =>
        p.name.toLocaleLowerCase('vi').includes(q) ||
        p.category.toLocaleLowerCase('vi').includes(q) ||
        p.description.toLocaleLowerCase('vi').includes(q)
      );
    }
    if (filters.category && filters.category !== 'Tất cả') {
      list = list.filter((p) => p.category === filters.category);
    }
    if (filters.gender && filters.gender !== 'Tất cả') {
      list = list.filter((p) => p.gender === filters.gender || p.gender === 'Unisex');
    }
    if (filters.size) {
      list = list.filter((p) => p.variants.some((v) => v.size === filters.size && v.inStock));
    }
    if (filters.color) {
      list = list.filter((p) => p.variants.some((v) => v.color === filters.color));
    }
    if (filters.priceMin !== undefined) {
      list = list.filter((p) => p.price >= filters.priceMin!);
    }
    if (filters.priceMax !== undefined) {
      list = list.filter((p) => p.price <= filters.priceMax!);
    }
    return respond(list);
  },

  getProduct: (productId: string) => {
    const product = products.find((p) => p.id === productId) ?? baseProducts.find((p) => p.id === productId);
    if (!product) return Promise.reject(new Error('Không tìm thấy sản phẩm.'));
    return respond(product);
  },

  getCart: () => respond(cart),

  updateCartQuantity: (cartItemId: string, nextQuantity: number) => {
    if (nextQuantity <= 0) {
      cart = {
        items: cart.items.filter((item) => item.id !== cartItemId),
        subtotal: 0,
        shippingFee: null,
        total: 0,
      };
    } else {
      cart = {
        ...cart,
        items: cart.items.map((item) =>
          item.id === cartItemId
            ? { ...item, quantity: nextQuantity, lineTotal: item.unitPrice * nextQuantity }
            : item
        ),
      };
    }
    cart.subtotal = cart.items.reduce((sum, item) => sum + item.lineTotal, 0);
    cart.shippingFee = cart.subtotal >= 1000000 || cart.subtotal === 0 ? 0 : 30000;
    cart.total = cart.subtotal + (cart.shippingFee ?? 0);
    return respond(cart);
  },

  addToCart: (product: Product, variantOrId: ProductVariant | string, quantity = 1) => {
    const variant =
      typeof variantOrId === 'string'
        ? product.variants.find((v) => v.id === variantOrId) ?? product.variants[0]
        : variantOrId;
    if (!variant) return Promise.reject(new Error("Không tìm thấy biến thể sản phẩm."));
    const existing = cart.items.find((item) => item.sku === variant.sku);
    let items: typeof cart.items;
    if (existing) {
      items = cart.items.map((item) =>
        item.sku === variant.sku
          ? {
              ...item,
              quantity: item.quantity + quantity,
              lineTotal: item.unitPrice * (item.quantity + quantity),
            }
          : item
      );
    } else {
      items = [
        ...cart.items,
        {
          id: `cart-${Date.now()}-${variant.sku}`,
          productId: product.id,
          productName: product.name,
          color: variant.color,
          size: variant.size,
          sku: variant.sku,
          unitPrice: product.price,
          quantity,
          lineTotal: product.price * quantity,
          imageUrl: product.imageUrl,
        },
      ];
    }
    const subtotal = items.reduce((sum, item) => sum + item.lineTotal, 0);
    const shippingFee = subtotal >= 1000000 || subtotal === 0 ? 0 : 30000;
    cart = { items, subtotal, shippingFee, total: subtotal + shippingFee };
    return respond(cart);
  },

  placeOrder: (input: { name: string; phone: string; address: string; paymentMethod: PaymentMethod }) => {
    if (cart.items.length === 0) return Promise.reject(new Error("Giỏ hàng đang trống."));
    const order: Order = {
      id: `new-${orderSequence}`,
      code: `MO-2611${String(200 + orderSequence)}`,
      placedAt: new Date().toLocaleString('vi-VN'),
      status: 'PENDING',
      paymentMethod: input.paymentMethod,
      paymentStatus: input.paymentMethod === 'ONLINE' ? 'Chờ thanh toán' : 'Chưa thanh toán',
      total: cart.total,
      expiresAt: new Date(Date.now() + 30000).toISOString(),
      itemSummary: cart.items.map((item) => `${item.productName} × ${item.quantity}`).join(' · '),
      shippingStatus: 'Đang xử lý',
    };
    orderSequence += 1;
    orders.unshift(order);
    cart = { items: [], subtotal: 0, shippingFee: null, total: 0 };
    return respond(order);
  },

  getOrders: () => respond(orders),
  getReturnInfo: () => respond({ available: false, message: "Chính sách đổi trả trong vòng 14 ngày đối với sản phẩm còn nguyên tem mác." }),

  getStaffProfile: () => respond(staffProfile),
  getAdminMetrics: () => respond(adminMetrics),
  getAdminProducts: () => respond(products),
  getInventory: () => respond(inventory),
  getAdminOrders: () => respond(orders),
  getPurchaseOrders: () => respond(purchaseOrders),
  getBusinessReport: () => respond(businessReport),

  getPosSnapshot: () => respond({ session: posSession, products: posProducts, cart: posCart }),
  searchPosProducts: (query: string) => {
    const term = query.trim().toLocaleLowerCase('vi');
    return respond(
      term
        ? posProducts.filter((product) => `${product.name} ${product.sku}`.toLocaleLowerCase('vi').includes(term))
        : posProducts,
    );
  },
  openPosSession: (openingCash: number) => {
    posSession = { status: 'OPEN', openedAt: new Date().toISOString(), openingCash };
    posCart = { items: [], total: 0 };
    return respond(posSession);
  },
  addPosItem: (product: PosProduct) => {
    if (posSession.status !== 'OPEN') return Promise.reject(new Error("Vui lòng mở phiên bán hàng trước."));
    const existing = posCart.items.find((line) => line.sku === product.sku);
    const items = existing
      ? posCart.items.map((line) => line.sku === product.sku
        ? { ...line, quantity: line.quantity + 1, lineTotal: line.price * (line.quantity + 1) }
        : line)
      : [...posCart.items, { ...product, quantity: 1, lineTotal: product.price }];
    posCart = { items, total: items.reduce((sum, line) => sum + line.lineTotal, 0) };
    return respond(posCart);
  },
  completePosSale: () => {
    if (posCart.items.length === 0) return Promise.reject(new Error('Chưa có sản phẩm trong giỏ.'));
    const receipt: PosReceipt = {
      code: `POS-2611-${String(receiptSequence).padStart(3, '0')}`,
      paidAt: new Date().toLocaleString('vi-VN'),
      paymentMethod: 'CASH',
      total: posCart.total,
    };
    receiptSequence += 1;
    posCart = { items: [], total: 0 };
    return respond({ receipt, cart: posCart });
  },
  closePosSession: (closingCash: number) => {
    const result = {
      session: { ...posSession, status: 'CLOSED' as const },
      closingCash,
      openingCash: posSession.openingCash,
    };
    posSession = { status: 'CLOSED', openedAt: null, openingCash: null };
    posCart = { items: [], total: 0 };
    return respond(result);
  },

  getLooks: () => respond(lookbook),
  getStylingBag: () => respond(stylingBag),
  addStylingPiece: (lookId: string, pieceId: string, variantId: string) => {
    const look = lookbook.find((entry) => entry.id === lookId);
    const piece = look?.pieces.find((entry) => entry.id === pieceId);
    if (!look || !piece) return Promise.reject(new Error("Không tìm thấy món phối."));
    try {
      return updateStylingBag([makeStylingBagItem(look, piece, variantId)]);
    } catch (reason) {
      return Promise.reject(reason);
    }
  },
  addCompleteLook: (lookId: string, selectedVariantIds: Record<string, string>) => {
    const look = lookbook.find((entry) => entry.id === lookId);
    if (!look) return Promise.reject(new Error("Không tìm thấy bộ phối."));
    try {
      const additions = look.pieces.map((piece) => {
        const variantId = selectedVariantIds[piece.id];
        if (!variantId) throw new Error('Vui lòng chọn màu và kích cỡ cho từng món.');
        return makeStylingBagItem(look, piece, variantId);
      });
      return updateStylingBag(additions);
    } catch (reason) {
      return Promise.reject(reason);
    }
  },
  removeStylingPiece: (itemId: string) => {
    const items = stylingBag.items.filter((item) => item.id !== itemId);
    stylingBag = {
      items,
      itemCount: items.reduce((sum, item) => sum + item.quantity, 0),
      total: items.reduce((sum, item) => sum + item.price * item.quantity, 0),
    };
    return respond(stylingBag);
  },
};