export type Theme = {
  ivory: string; linen: string; ink: string; graphite: string;
  champagne: string; amber: string; charcoal: string; stone: string;
};
export type Brand = { name: string; tagline: string; logo_url: string | null; copyright: string };
export type SeoSettings = {
  default_title: string; title_template: string; description: string;
  og_image_url: string | null; google_analytics_id: string; search_console_verification: string;
};
export type SiteSettings = {
  brand: Brand; theme: Theme; seo: SeoSettings;
  social: Record<string, string>; footer: { blurb: string };
  catalogue: { products_per_page: number; show_wishlist: boolean; show_compare: boolean };
  contact: { heading: string; text: string; show_enquiry_form: boolean };
};

export type Category = {
  id: string; parent_id: string | null; slug: string; name: string; description: string | null;
  image_url: string | null; sort_order: number; is_enabled: boolean; is_featured: boolean;
  seo_title: string | null; seo_description: string | null;
};
export type Finish = {
  id: string; name: string; finish_type: string; roughness: number; metalness: number;
  clearcoat: number; description: string | null; is_enabled: boolean; sort_order: number;
};
export type Colour = { id: string; name: string; hex: string; finish_id: string | null; is_enabled: boolean; sort_order: number };

export type ProductImage = {
  id: string; product_id: string; media_type: 'image' | 'video'; storage_path: string; url: string;
  thumb_url: string | null; width: number | null; height: number | null; alt: string | null;
  caption: string | null; colour_id: string | null; sort_order: number; is_main: boolean;
};
export type ProductModel = {
  id: string; product_id: string; format: 'stl' | 'glb' | 'gltf'; role: 'original' | 'display';
  bucket: string; storage_path: string; url: string | null; file_name: string | null; size_bytes: number | null;
  status: 'uploaded' | 'processing' | 'ready' | 'failed'; error: string | null; triangle_count: number | null;
  bbox: { min: number[]; max: number[]; size: number[] } | null; recolour_materials: string[];
  is_active: boolean; created_at: string; source_model_id: string | null;
};
export type ProductVariant = {
  id: string; product_id: string; variant_type: 'size' | 'material' | 'cable_length' | 'installation';
  label: string; details: string | null; height: number | null; width: number | null; diameter: number | null;
  is_default: boolean; sort_order: number;
};
export type ProductSpec = { id: string; product_id: string; spec_group: string; label: string; value: string; sort_order: number };
export type ProductFile = {
  id: string; product_id: string; label: string; file_kind: string; bucket: string; storage_path: string;
  url: string | null; size_bytes: number | null; is_public: boolean; sort_order: number;
};
export type ModelSettings = {
  scale?: number; rotation?: [number, number, number]; camera?: [number, number, number];
  minDistance?: number; maxDistance?: number; minPolarAngle?: number; maxPolarAngle?: number;
  environment?: 'studio' | 'warm' | 'night'; background?: string; autoRotate?: boolean; upAxis?: 'z' | 'y';
  /** Light switch and Room view. 'auto' (or empty) follows the lamp's category: see lib/rooms.ts. */
  room?: 'auto' | 'pendant' | 'table' | 'floor' | 'wall' | 'light' | 'off';
  /** Material names that light up. Empty = found automatically. */
  glow?: string[];
};
export type Product = {
  id: string; slug: string; code: string | null; name: string; short_description: string | null;
  long_description: string | null; category_id: string | null; subcategory_id: string | null; tags: string[];
  is_featured: boolean; is_new_arrival: boolean; is_demo: boolean; status: 'draft' | 'published';
  availability: string; price: number | null; price_currency: string; show_price: boolean;
  dimension_unit: 'mm' | 'cm' | 'in'; height: number | null; width: number | null; depth: number | null;
  diameter: number | null; weight_kg: number | null; cable_length: number | null;
  custom_dimensions: { label: string; value: string }[]; installation_type: string | null;
  material_summary: string | null; model_settings: ModelSettings; enquiry_type: string;
  seo_title: string | null; seo_description: string | null; sort_order: number;
  published_at: string | null; created_at: string; updated_at: string;
};
export type ProductCard = Pick<Product, 'id' | 'slug' | 'name' | 'code' | 'is_featured' | 'is_new_arrival' | 'is_demo' | 'availability' | 'published_at' | 'category_id'> & {
  image: { url: string; alt: string | null; width: number | null; height: number | null } | null;
  hoverImage: { url: string; alt: string | null } | null;
  colours: { name: string; hex: string }[];
  categoryName: string | null;
};
export type ProductFull = Product & {
  images: ProductImage[]; model: ProductModel | null; colours: (Colour & { is_default: boolean })[];
  finishes: (Finish & { is_default: boolean })[]; variants: ProductVariant[]; specs: ProductSpec[];
  files: ProductFile[]; category: Category | null; subcategory: Category | null;
};

export type HomepageSection = {
  id: string; section_type: string; title: string; sort_order: number; is_enabled: boolean;
  content: Record<string, unknown>; draft_content?: Record<string, unknown> | null;
};
export type WebsitePage = {
  id: string; slug: string; title: string; layout: string; hero_image_url: string | null; body: string;
  draft_title: string | null; draft_body: string | null; status: string; seo_title: string | null; seo_description: string | null;
};
export type Article = {
  id: string; slug: string; title: string; excerpt: string | null; cover_url: string | null; body: string;
  author: string | null; status: string; published_at: string | null; reading_minutes: number | null;
  is_featured: boolean; is_demo: boolean; related_product_ids: string[]; seo_title: string | null; seo_description: string | null;
};
export type Inspiration = {
  id: string; slug: string; title: string; description: string | null; cover_url: string | null;
  product_ids: string[]; is_enabled: boolean; is_demo?: boolean; sort_order: number;
};
export type NavItem = { id: string; location: string; label: string; href: string; sort_order: number; is_enabled: boolean };
export type WhatsAppContact = {
  id: string; label: string; country_code: string; phone_number: string; enquiry_type: string;
  is_primary: boolean; is_active: boolean; default_message: string | null; sort_order: number;
};
