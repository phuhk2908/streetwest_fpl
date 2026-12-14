import { ChangeDetectionStrategy, Component, OnInit } from '@angular/core';
import { MessageService } from 'primeng/api';
import { CartService } from 'src/app/core/services/cart.service';
import { WishListService } from 'src/app/core/services/wishlist.service';
import { Product } from 'src/app/interface/product';

@Component({
  standalone: false,
  changeDetection: ChangeDetectionStrategy.Eager,
  selector: 'app-wishlist',
  templateUrl: './wishlist.component.html',
  styleUrls: ['./wishlist.component.scss'],
})
export class WishlistComponent implements OnInit {
  wishList: Product[] = [];
  quantity: number = 0;
  constructor(
    private messageService: MessageService,
    private cartService: CartService,
    private wish: WishListService
  ) {
    window.scrollTo(0, 0);
  }
  ngOnInit(): void {
    this.wish.getWishList().subscribe((data: any) => {
      this.wishList = data;
    });
  }
  delWish(id: string) {
    this.wish.delWish(id);
  }
  addToCart(product: Product) {
    product.quantity = ++this.quantity;
    product.sizeSelected = 'M';
    this.cartService.addToCart(product);
    this.messageService.add({
      severity: 'success',
      detail: 'Đã thêm vào giỏ hàng',
    });
  }
}
