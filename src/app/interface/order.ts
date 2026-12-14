import { Product } from './product';

export interface BillingDetails {
  fullName: string;
  phone: string;
  address: string;
  city: string;
}

export interface OrderTotals {
  subtotal: number;
  shipping: number;
  total: number;
}

export type OrderLine = Pick<Product, 'id' | 'name' | 'price' | 'img'> & {
  quantity: number;
  sizeSelected: string;
};

export interface CheckoutQuote extends OrderTotals {
  items: OrderLine[];
}

export interface Receipt extends CheckoutQuote {
  id: string;
}

export type CheckoutResult = Receipt | { kind: 'price-changed'; quote: CheckoutQuote };
export type CheckoutRecovery = { kind: 'placed'; receipt: Receipt } | { kind: 'released' | 'removed' };

export interface Order extends BillingDetails {
  id: string;
  idOrder: string;
  userID: string;
  date: number;
  total: number;
  status: number;
}

export interface OrderDetails {
  cart: OrderLine[];
  total: number;
  subtotal: number | null;
  shipping: number | null;
}
