import { Injectable, computed, signal } from '@angular/core';
import { Functions } from '@angular/fire/functions';
import { httpsCallable } from 'firebase/functions';
import { BillingDetails, Receipt } from 'src/app/interface/order';
import { Product } from 'src/app/interface/product';

export type CartLine = Product & { sizeSelected: string; quantity: number };
const sameLine = (a: CartLine, b: CartLine) => a.id === b.id && a.sizeSelected === b.sizeSelected;

@Injectable({ providedIn: 'root' })
export class CartService {
  private readonly lines = signal<CartLine[]>(this.readCart());
  readonly items = this.lines.asReadonly();
  readonly totals = computed(() => {
    const subtotal = this.items().reduce((sum, item) => sum + item.price * item.quantity, 0);
    const shipping = subtotal && subtotal <= 300000 ? 15000 : 0;
    return { subtotal, shipping, total: subtotal + shipping };
  });
  private pending = this.readPending();

  constructor(private functions: Functions) {}

  addToCart(item: CartLine) {
    const maximum = item.size[item.sizeSelected]?.amount ?? 0;
    const current = this.lines().find(line => sameLine(line, item));
    if (!Number.isSafeInteger(item.quantity) || item.quantity < 1 || (current?.quantity ?? 0) + item.quantity > maximum) {
      return false;
    }
    const lines = this.items();
    this.saveCart(current
      ? lines.map(line => sameLine(line, item) ? { ...line, quantity: line.quantity + item.quantity } : line)
      : [...lines, { ...item }]);
    return true;
  }

  setQuantity(item: CartLine, quantity: number) {
    if (!Number.isSafeInteger(quantity) || quantity < 1 || quantity > (item.size[item.sizeSelected]?.amount ?? 0)) return;
    this.saveCart(this.items().map(line => sameLine(line, item) ? { ...line, quantity } : line));
  }

  removeProduct(item: CartLine) {
    this.saveCart(this.items().filter(line => !sameLine(line, item)));
  }

  async createOrder(billing: BillingDetails) {
    const submitted = this.lines();
    const items = submitted.map(({ id, sizeSelected, quantity }) => ({ productId: id, size: sizeSelected, quantity }));
    if (items.length === 0) throw new Error('The cart is empty.');
    const normalized = {
      fullName: billing.fullName.trim(), phone: billing.phone.trim(),
      address: billing.address.trim(), city: billing.city.trim(),
    };
    const payload = new TextEncoder().encode(JSON.stringify({ billing: normalized, items }));
    const fingerprint = Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', payload)),
      byte => byte.toString(16).padStart(2, '0')).join('');
    if (this.pending?.fingerprint !== fingerprint) {
      this.pending = { fingerprint, requestId: crypto.randomUUID() };
      this.persist('streetwest-checkout', this.pending);
    }
    const pending = this.pending;
    const { data } = await httpsCallable<unknown, Receipt>(this.functions, 'checkout')({
      billing: normalized, items, requestId: pending.requestId,
    });
    if (this.pending === pending) {
      this.pending = undefined;
      this.persist('streetwest-checkout', null);
    }
    this.saveCart(this.items().flatMap(line => {
      const ordered = submitted.find(item => sameLine(item, line));
      if (!ordered) return [line];
      return line.quantity > ordered.quantity ? [{ ...line, quantity: line.quantity - ordered.quantity }] : [];
    }));
    return data;
  }

  private readCart(): CartLine[] {
    try {
      const saved: unknown = JSON.parse(sessionStorage.getItem('streetwest-cart') ?? '[]');
      return Array.isArray(saved) ? saved.filter(item => item && typeof item.id === 'string' &&
        typeof item.sizeSelected === 'string' && item.size?.[item.sizeSelected] &&
        Number.isSafeInteger(item.quantity) && item.quantity > 0 && Number.isFinite(item.price)) : [];
    } catch { return []; }
  }

  private readPending(): { fingerprint: string; requestId: string } | undefined {
    try {
      const saved = JSON.parse(sessionStorage.getItem('streetwest-checkout') ?? 'null');
      return saved && /^[a-f0-9]{64}$/.test(saved.fingerprint) && /^[a-f0-9-]{36}$/.test(saved.requestId)
        ? { fingerprint: saved.fingerprint, requestId: saved.requestId } : undefined;
    } catch { return undefined; }
  }

  private saveCart(items: CartLine[]) {
    this.lines.set(items);
    this.persist('streetwest-cart', items);
  }

  private persist(key: string, value: unknown) {
    try {
      if (value === null) sessionStorage.removeItem(key);
      else sessionStorage.setItem(key, JSON.stringify(value));
    } catch { /* Checkout still works in memory when storage is blocked. */ }
  }
}
