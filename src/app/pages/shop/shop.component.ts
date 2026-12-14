import { Component, DestroyRef, OnInit, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { MessageService } from 'primeng/api';
import { Slider } from 'primeng/slider';
import { Subject, combineLatest, debounceTime } from 'rxjs';
import { BreadcrumbComponent } from '../../components/breadcrumb/breadcrumb.component';
import { VndPipe } from '../../core/pipe/format.pipe';
import { OrderByDirection } from '@angular/fire/firestore';
import { CartService } from '../../core/services/cart.service';
import { ProductFilter, ProductService } from '../../core/services/product.services';
import { WishListService } from '../../core/services/wishlist.service';
import { Category, Product } from '../../interface/product';

type CatalogPage = Awaited<ReturnType<ProductService['getPage']>>;
const pageSize = 9;

@Component({
  selector: 'app-shop',
  templateUrl: './shop.component.html',
  styleUrl: './shop.component.scss',
  imports: [BreadcrumbComponent, RouterLink, FormsModule, Slider, VndPipe],
})
export class ShopComponent implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly productService = inject(ProductService);
  private readonly messages = inject(MessageService);
  private readonly cart = inject(CartService);
  private readonly wishlist = inject(WishListService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly priceChanges = new Subject<void>();
  private cursors: Array<CatalogPage['next']> = [];
  private searchCatalog?: Promise<Product[]>;
  private request = 0;
  private keywords = '';
  private categorySlug = '';
  private hasPriceFilter = false;

  readonly categories = signal<Category[]>([]);
  readonly products = signal<Product[]>([]);
  readonly page = signal(0);
  readonly next = signal(false);
  readonly loading = signal(true);
  readonly error = signal('');
  readonly maxPrice = 1000000;
  prices: [number, number] = [0, this.maxPrice];
  sort: OrderByDirection = 'asc';

  ngOnInit() {
    this.priceChanges.pipe(debounceTime(180), takeUntilDestroyed(this.destroyRef)).subscribe(() => this.reset());
    combineLatest([this.route.paramMap, this.route.queryParamMap, this.productService.getAllCategory()])
      .pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
        next: ([params, query, categories]) => {
          this.categories.set(categories);
          this.categorySlug = params.get('id') ?? '';
          this.keywords = (query.get('q') ?? '').trim().toLocaleLowerCase('vi');
          this.reset();
        },
        error: () => {
          this.loading.set(false);
          this.error.set('Không thể tải danh mục sản phẩm.');
        },
      });
  }

  changePrice(values: number[]) {
    if (values.length !== 2) return;
    this.prices = [values[0], values[1]];
    this.hasPriceFilter = true;
    this.request++;
    this.loading.set(true);
    this.priceChanges.next();
  }

  changeSort(value: OrderByDirection) {
    this.sort = value;
    this.reset();
  }

  reset() {
    this.cursors = [undefined];
    this.next.set(false);
    void this.load(0);
  }

  async load(index: number) {
    if (index < 0) return;
    const request = ++this.request;
    this.loading.set(true);
    this.error.set('');
    try {
      const category = this.categories().find(item => item.slug === this.categorySlug);
      if (this.categorySlug && !category) {
        this.products.set([]);
        this.page.set(0);
        this.next.set(false);
        return;
      }
      const filter: ProductFilter = {
        category: category?.id ?? '', bounds: this.hasPriceFilter ? this.prices : null, sort: this.sort,
      };
      let result: CatalogPage;
      if (this.keywords) {
        this.searchCatalog ??= this.productService.getSearchCatalog().catch(error => {
          this.searchCatalog = undefined;
          throw error;
        });
        const keyword = this.keywords;
        const products = (await this.searchCatalog).filter(product =>
          product.name.toLocaleLowerCase('vi').includes(keyword) &&
          (!filter.category || product.idCategory === filter.category) &&
          (!filter.bounds || (product.price >= filter.bounds[0] && product.price <= filter.bounds[1])))
          .sort((a, b) => (a.price - b.price) * (filter.sort === 'asc' ? 1 : -1));
        if (request !== this.request) return;
        this.products.set(products.slice(index * pageSize, (index + 1) * pageSize));
        this.next.set((index + 1) * pageSize < products.length);
      } else {
        result = await this.productService.getPage(filter, pageSize, this.cursors[index]);
        if (request !== this.request) return;
        this.products.set(result.products);
        this.cursors[index + 1] = result.next;
        this.next.set(!!result.next);
      }
      this.page.set(index);
    } catch {
      if (request === this.request) this.error.set('Không thể tải sản phẩm. Vui lòng thử lại.');
    } finally {
      if (request === this.request) this.loading.set(false);
    }
  }

  addToCart(product: Product) {
    const size = Object.keys(product.size).find(size => product.size[size].amount > 0);
    const added = !!size && this.cart.addToCart({ ...product, sizeSelected: size, quantity: 1 });
    this.messages.add({ severity: added ? 'success' : 'warn', detail: added ? 'Đã thêm vào giỏ hàng' : 'Số lượng còn lại không đủ' });
  }

  addToWishlist(product: Product) {
    const message = this.wishlist.addWishList(product);
    this.messages.add({ severity: message ? 'info' : 'success', detail: message || 'Đã thêm vào danh sách yêu thích' });
  }
}
