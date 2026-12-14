import { Injectable, computed, signal } from '@angular/core';
import { Functions } from '@angular/fire/functions';
import { httpsCallable } from 'firebase/functions';
import { BillingDetails, CheckoutQuote, CheckoutRecovery, CheckoutResult, Receipt } from 'src/app/interface/order';
import { AuthService } from './auth/auth.service';
import { Product } from 'src/app/interface/product';

export type CartLine = Product & { sizeSelected: string; quantity: number };
type LineKey = Pick<CartLine, 'id' | 'sizeSelected'>;
const sameLine = (a: LineKey, b: LineKey) => a.id === b.id && a.sizeSelected === b.sizeSelected;

@Injectable({ providedIn: 'root' })
export class CartService {
  private readonly lines = signal<CartLine[]>(this.readCart());
  readonly items = this.lines.asReadonly();
  readonly totals = computed(() => {
    const subtotal = this.items().reduce((sum, item) => sum + item.price * item.quantity, 0);
    const shipping = this.items().length && subtotal <= 300000 ? 15000 : 0;
    return { subtotal, shipping, total: subtotal + shipping };
  });
  private readonly pending = new Map<string, string>();

  constructor(private functions: Functions, private auth: AuthService) {}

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

  matchesCart(quote: CheckoutQuote) {
    const lines = this.items();
    return quote.items.length === lines.length && lines.every(line =>
      quote.items.some(item => sameLine(line, item) && line.quantity === item.quantity));
  }

  async recoverPendingOrder(): Promise<CheckoutRecovery | null> {
    const user = await this.auth.getCurrentUser();
    return user ? this.recoverFor(user.uid) : null;
  }

  async createOrder(billing: BillingDetails, quote: CheckoutQuote | null): Promise<CheckoutResult | CheckoutRecovery> {
    const user = await this.auth.getCurrentUser();
    if (!user) throw new Error('Sign in to place an order.');

    const recovered = await this.recoverFor(user.uid);
    if (recovered) return recovered;

    const submitted = this.items();
    if (!submitted.length) throw new Error('The cart is empty.');
    if (quote && !this.matchesCart(quote)) throw new Error('The cart changed after the quote was shown.');

    const items = submitted.map(line => ({
      productId: line.id,
      size: line.sizeSelected,
      quantity: line.quantity,
      expectedUnitPrice: quote?.items.find(item => sameLine(item, line))?.price ?? line.price,
    }));
    const requestId = crypto.randomUUID();
    this.savePending(user.uid, requestId);
    const { data } = await httpsCallable<unknown, CheckoutResult>(this.functions, 'checkout')({
      billing, items, requestId, expectedTotal: quote?.total ?? this.totals().total,
    });
    await this.verifyUser(user.uid);
    if (!('kind' in data)) this.applyReceipt(data);
    this.savePending(user.uid, null);
    return data;
  }

  private async recoverFor(uid: string): Promise<CheckoutRecovery | null> {
    const requestId = this.readPending(uid);
    if (!requestId) return null;

    const { data } = await httpsCallable<{ requestId: string }, CheckoutRecovery>(
      this.functions, 'recoverCheckout',
    )({ requestId });
    await this.verifyUser(uid);
    if (data.kind === 'placed') this.applyReceipt(data.receipt);
    this.savePending(uid, null);
    return data;
  }

  private async verifyUser(uid: string) {
    if ((await this.auth.getCurrentUser())?.uid !== uid) throw new Error('The signed-in account changed.');
  }

  private applyReceipt(receipt: Receipt) {
    this.saveCart(this.items().flatMap(line => {
      const ordered = receipt.items.find(item => sameLine(item, line));
      if (!ordered) return [line];
      return line.quantity > ordered.quantity ? [{ ...line, quantity: line.quantity - ordered.quantity }] : [];
    }));
  }

  private readCart(): CartLine[] {
    try {
      const saved: unknown = JSON.parse(sessionStorage.getItem('streetwest-cart') ?? '[]');
      return Array.isArray(saved) ? saved.filter(item => item && typeof item.id === 'string' &&
        typeof item.sizeSelected === 'string' && item.size?.[item.sizeSelected] &&
        Number.isSafeInteger(item.quantity) && item.quantity > 0 && Number.isFinite(item.price)) : [];
    } catch { return []; }
  }

  private readPending(uid: string) {
    const requestId = this.pending.get(uid);
    if (requestId) return requestId;
    try {
      const saved = sessionStorage.getItem(`streetwest-checkout:${uid}`);
      if (saved && /^[a-f0-9-]{36}$/.test(saved)) return saved;

      // Carry unresolved attempts forward from the previous client build.
      const legacy: unknown = JSON.parse(sessionStorage.getItem('streetwest-checkout') ?? 'null');
      const legacyId = (legacy as { requestId?: unknown } | null)?.requestId;
      if (typeof legacyId === 'string' && /^[a-f0-9-]{36}$/.test(legacyId)) {
        this.savePending(uid, legacyId);
        sessionStorage.removeItem('streetwest-checkout');
        return legacyId;
      }
    } catch { /* Checkout still works in memory when storage is blocked. */ }
    return null;
  }

  private savePending(uid: string, requestId: string | null) {
    if (requestId) this.pending.set(uid, requestId);
    else this.pending.delete(uid);
    try {
      const key = `streetwest-checkout:${uid}`;
      if (requestId) sessionStorage.setItem(key, requestId);
      else sessionStorage.removeItem(key);
    } catch { /* Checkout still works in memory when storage is blocked. */ }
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
