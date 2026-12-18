export interface Product {
  slug: string;
  name: string;
  description: string;
}

export const PRODUCTS: readonly Product[] = [
  { slug: 'widget-1', name: 'Widget 1', description: 'A server-rendered product page.' },
  { slug: 'widget-2', name: 'Widget 2', description: 'A second valid product slug.' },
];

export function findProduct(slug: string | null | undefined): Product | undefined {
  return PRODUCTS.find((product) => product.slug === slug);
}
