import { KeyValuePipe } from '@angular/common';
import { Component, DestroyRef, OnInit, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { MessageService } from 'primeng/api';
import { catchError, from, map, of, switchMap, tap } from 'rxjs';
import { BreadcrumbComponent } from '../../components/breadcrumb/breadcrumb.component';
import { NewsletterComponent } from '../../components/newsletter/newsletter.component';
import { VndPipe } from '../../core/pipe/format.pipe';
import { CartService } from '../../core/services/cart.service';
import { ProductService } from '../../core/services/product.services';
import { WishListService } from '../../core/services/wishlist.service';
import { Product } from '../../interface/product';

@Component({
  selector: 'app-product-detail',
  templateUrl: './product-detail.component.html',
  styleUrl: './product-detail.component.scss',
  imports: [BreadcrumbComponent, NewsletterComponent, KeyValuePipe, ReactiveFormsModule, RouterLink, VndPipe],
})
export class ProductDetailComponent implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly products = inject(ProductService);
  private readonly cart = inject(CartService);
  private readonly wishlist = inject(WishListService);
  private readonly messages = inject(MessageService);
  private readonly destroyRef = inject(DestroyRef);
  readonly product = signal<Product | null>(null);
  readonly loading = signal(true);
  readonly failed = signal(false);
  readonly form = inject(FormBuilder).nonNullable.group({
    size: ['', Validators.required],
    quantity: [1, [Validators.required, Validators.min(1)]],
  });

  ngOnInit() {
    this.route.paramMap.pipe(
      map(params => params.get('id') ?? ''),
      tap(() => {
        this.loading.set(true);
        this.failed.set(false);
        this.form.reset();
      }),
      switchMap(id => from(this.products.getProductBySlug(id)).pipe(catchError(() => {
        this.failed.set(true);
        return of(null);
      }))),
      takeUntilDestroyed(this.destroyRef),
    ).subscribe(product => {
      this.product.set(product);
      this.loading.set(false);
    });
  }

  available(product: Product) { return product.size[this.form.controls.size.value]?.amount ?? 0; }

  addToCart(product: Product) {
    if (this.form.invalid) return;
    const { size, quantity } = this.form.getRawValue();
    const added = this.cart.addToCart({ ...product, sizeSelected: size, quantity });
    this.messages.add({ severity: added ? 'success' : 'warn', detail: added ? 'Đã thêm vào giỏ hàng' : 'Số lượng còn lại không đủ' });
  }

  handleWishList(product: Product) {
    const message = this.wishlist.addWishList(product);
    this.messages.add({ severity: message ? 'info' : 'success', detail: message || 'Đã thêm vào danh sách yêu thích' });
  }
}
