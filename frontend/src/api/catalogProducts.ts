import type { Product, ProductVariant } from './types';

type CatalogProductRow = {
  id: string;
  name: string;
  category: string;
  filename?: string;
  price: number;
  color: string;
};

const productRows: CatalogProductRow[] = [
  { id: 'k20-01', name: 'Áo khoác hoodie khóa kéo màu kem', category: 'Áo khoác', filename: '01_cream_zip_hoodie-cutout.png', price: 299000, color: 'Kem' },
  { id: 'k20-02', name: 'Áo khoác thể thao đen viền piping', category: 'Áo khoác', filename: '02_black_piped_track_jacket-cutout.png', price: 299000, color: 'Đen' },
  { id: 'k20-03', name: 'Áo khoác varsity xanh navy chữ R', category: 'Áo khoác', filename: '03_gray_basic_hoodie-cutout.png', price: 199000, color: 'Xanh navy' },
  { id: 'k20-04', name: 'Áo hoodie xám basic', category: 'Áo khoác', filename: '04_navy_r_letter_varsity_jacket-cutout.png', price: 299000, color: 'Xám' },
  { id: 'k20-05', name: 'Áo khoác fleece phối màu be', category: 'Áo khoác', filename: '05_beige_colorblock_fleece_jacket-cutout.png', price: 299000, color: 'Be' },
  { id: 'k20-06', name: 'Áo polo trắng viền cổ', category: 'Áo', filename: '06_cream_crewneck_sweatshirt-cutout.png', price: 199000, color: 'Trắng' },
  { id: 'k20-07', name: 'Áo sơ mi xanh pastel kẻ sọc', category: 'Áo', filename: '07_navy_star_knit_sweater-cutout.png', price: 199000, color: 'Xanh pastel' },
  { id: 'k20-08', name: 'Áo sweater cổ tròn màu kem', category: 'Áo khoác', filename: '08_pastel_blue_striped_shirt-cutout.png', price: 199000, color: 'Kem' },
  { id: 'k20-09', name: 'Áo thun đen basic', category: 'Áo', filename: '09_white_contrast_trim_polo-cutout.png', price: 199000, color: 'Đen' },
  { id: 'k20-10', name: 'Áo len navy họa tiết ngôi sao', category: 'Áo khoác', filename: '10_black_basic_tshirt-cutout.png', price: 199000, color: 'Xanh navy' },
  { id: 'k20-11', name: 'Áo hoodie xanh olive', category: 'Áo khoác', filename: '11_olive_green_hoodie-cutout.png', price: 199000, color: 'Xanh olive' },
  { id: 'k20-13', name: 'Áo sơ mi flannel caro nâu', category: 'Áo', filename: '13_brown_plaid_flannel_shirt-cutout.png', price: 199000, color: 'Caro nâu' },
  { id: 'k20-14', name: 'Áo sơ mi khoác màu charcoal', category: 'Áo khoác', filename: '14_charcoal_overshirt-cutout.png', price: 299000, color: 'Charcoal' },
  { id: 'k20-15', name: 'Áo polo dài tay kẻ ngang', category: 'Áo', filename: '15_black_cream_striped_long_sleeve_polo-cutout.png', price: 199000, color: 'Đen / kem' },
  { id: 'k20-16', name: 'Quần jeans ống rộng xanh nhạt', category: 'Quần', filename: '16_light_blue_wide_leg_jeans-cutout.png', price: 399000, color: 'Xanh nhạt' },
  { id: 'k20-17', name: 'Quần cargo đen nhiều túi', category: 'Quần', filename: '17_black_multi_pocket_cargo_pants-cutout.png', price: 399000, color: 'Đen' },
  { id: 'k20-18', name: 'Quần cargo màu beige', category: 'Quần', filename: '18_beige_cargo_pants-cutout.png', price: 399000, color: 'Be' },
  { id: 'k20-19', name: 'Quần jogger nỉ xám', category: 'Quần', filename: '19_gray_fleece_jogger_pants-cutout.png', price: 399000, color: 'Xám' },
  { id: 'k20-20', name: 'Chân váy đen', category: 'Chân váy', filename: '20_black_pleated_skirt-cutout.png', price: 299000, color: 'Đen' },
];

const sizes = ['S', 'M', 'L'];

function variantsFor(row: CatalogProductRow): ProductVariant[] {
  const productNumber = row.id.slice(row.id.lastIndexOf('-') + 1).padStart(2, '0');
  return sizes.map((size) => ({
    id: `v-${row.id}-${size.toLowerCase()}`,
    color: row.color,
    size,
    sku: `K20-${productNumber}-${size}`,
    inStock: true,
  }));
}

export const catalogProducts: Product[] = productRows.map((row) => {
  const imageUrl = row.filename ? `/images/products/${row.filename}` : undefined;
  const productNumber = row.id.slice(row.id.lastIndexOf('-') + 1).padStart(2, '0');
  return {
    id: `p-${row.id}`,
    name: row.name,
    category: row.category,
    gender: 'Unisex',
    price: row.price,
    description: row.name,
    artworkColor: '#FFFFFF',
    ...(imageUrl ? { imageUrl, images: [imageUrl] } : {}),
    sku: `K20-${productNumber}`,
    variants: variantsFor(row),
  };
});
