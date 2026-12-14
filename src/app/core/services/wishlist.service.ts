import { Injectable, signal } from '@angular/core';
import { Product } from 'src/app/interface/product';

@Injectable({ providedIn: 'root' })
export class WishlistService {
  private readonly state = signal<Product[]>(this.readSaved());
  readonly items = this.state.asReadonly();

  addWishList(product: Product) {
    if (this.items().some(item => item.id === product.id)) return 'Đã có trong danh sách';
    this.save([...this.items(), product]);
    return '';
  }

  delWish(id: string) {
    this.save(this.items().filter(item => item.id !== id));
  }

  private readSaved(): Product[] {
    try {
      const parsed: unknown = JSON.parse(localStorage.getItem('wish') ?? '[]');
      return Array.isArray(parsed) ? parsed.filter(item => item && typeof item.id === 'string') : [];
    } catch {
      return [];
    }
  }

  private save(items: Product[]) {
    this.state.set(items);
    try { localStorage.setItem('wish', JSON.stringify(items)); } catch { /* Available for this session. */ }
  }
}
