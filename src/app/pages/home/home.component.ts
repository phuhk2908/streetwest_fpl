import { Component, OnInit, inject, signal } from '@angular/core';
import { ProductService } from 'src/app/core/services/product.services';
import { ProductRailComponent } from './product-rail.component';
import { Product } from 'src/app/interface/product';
import { HomeCarouselComponent } from './home-carousel/home-carousel.component';
import { HomeCategoryComponent } from './home-category/home-category.component';
import { FirstBannerComponent } from './first-banner/first-banner.component';
import { NewsletterComponent } from '../../components/newsletter/newsletter.component';

@Component({
  selector: 'app-home',
  templateUrl: './home.component.html',
  styleUrl: './home.component.scss',
  imports: [HomeCarouselComponent, HomeCategoryComponent, FirstBannerComponent, NewsletterComponent, ProductRailComponent],
})
export class HomeComponent implements OnInit {
  private readonly productService = inject(ProductService);
  readonly productsFeature = signal<Product[]>([]);
  readonly productsNew = signal<Product[]>([]);
  readonly loading = signal(true);
  readonly error = signal(false);

  async ngOnInit() {
    try {
      const { newest, featured } = await this.productService.getHomeProducts();
      this.productsNew.set(newest);
      this.productsFeature.set(featured);
    } catch {
      this.error.set(true);
    } finally {
      this.loading.set(false);
    }
  }
}
