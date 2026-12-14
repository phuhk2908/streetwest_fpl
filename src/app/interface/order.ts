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

export interface Receipt extends OrderTotals {
  id: string;
  items: OrderLine[];
}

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
