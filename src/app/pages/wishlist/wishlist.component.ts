import { Component, inject } from '@angular/core';
import { MessageService } from 'primeng/api';
import { CartService } from 'src/app/core/services/cart.service';
import { WishListService } from 'src/app/core/services/wishlist.service';
import { Product } from 'src/app/interface/product';
import { BreadcrumbComponent } from '../../components/breadcrumb/breadcrumb.component';
import { VndPipe } from '../../core/pipe/format.pipe';

@Component({
  selector: 'app-wishlist',
  templateUrl: './wishlist.component.html',
  styleUrl: './wishlist.component.scss',
  imports: [BreadcrumbComponent, VndPipe],
})
export class WishlistComponent {
  private readonly messages = inject(MessageService);
  private readonly cart = inject(CartService);
  readonly wishlist = inject(WishListService);

  delWish(id: string) { this.wishlist.delWish(id); }

  addToCart(product: Product) {
    const size = Object.keys(product.size ?? {}).find(size => product.size[size].amount > 0);
    const added = !!size && this.cart.addToCart({ ...product, sizeSelected: size, quantity: 1 });
    this.messages.add({ severity: added ? 'success' : 'warn', detail: added ? 'Đã thêm vào giỏ hàng' : 'Số lượng còn lại không đủ' });
  }
}
