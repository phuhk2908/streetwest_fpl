import { Component, computed, inject, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { AuthService } from '../../core/services/auth/auth.service';
import { CartService } from '../../core/services/cart.service';
import { WishListService } from '../../core/services/wishlist.service';

@Component({
  selector: 'app-header',
  templateUrl: './header.component.html',
  styleUrl: './header.component.scss',
  imports: [RouterLink],
})
export class HeaderComponent {
  private readonly cart = inject(CartService);
  private readonly wish = inject(WishListService);
  private readonly router = inject(Router);
  readonly authService = inject(AuthService);
  readonly visible = signal(true);
  readonly wishCount = computed(() => this.wish.items().length);
  readonly listCartLength = computed(() => this.cart.items().reduce((sum, item) => sum + item.quantity, 0));

  sendKeySearch(input: HTMLInputElement) {
    const search = input.value.trim();
    input.value = '';
    void this.router.navigate(['/shop'], { queryParams: search ? { q: search } : {} });
  }
}
