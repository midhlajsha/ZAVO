import { Category, Product, SiteSettings } from '../types';
import catalog from './catalog.json';

export const SAMPLE_SETTINGS: SiteSettings = catalog.settings as SiteSettings;
export const SAMPLE_CATEGORIES: Category[] = catalog.categories as Category[];
export const SAMPLE_PRODUCTS: Product[] = catalog.products as Product[];
