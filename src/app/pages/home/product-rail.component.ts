import { Component, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { VndPipe } from '../../core/pipe/format.pipe';
import { Product } from '../../interface/product';

@Component({
  selector: 'app-product-rail',
  imports: [RouterLink, VndPipe],
  template: `
    <section class="container mb-5">
      <div class="d-flex align-items-center justify-content-between">
        <h2>{{ title() }}</h2>
        <div>
          <button type="button" class="btn btn-outline-dark me-1" (click)="move(rail, -1)" aria-label="Sản phẩm trước"><i class="bi bi-chevron-left" aria-hidden="true"></i></button>
          <button type="button" class="btn btn-outline-dark" (click)="move(rail, 1)" aria-label="Sản phẩm sau"><i class="bi bi-chevron-right" aria-hidden="true"></i></button>
        </div>
      </div>
      <div #rail class="d-flex gap-3 overflow-auto product-rail">
        @for (product of products(); track product.id) {
          <article>
            <a [routerLink]="['/product', product.slug || product.id]">
              @if (product.img[0]) {
                <img class="w-100 object-fit-cover" [src]="product.img[0]" [alt]="product.name" loading="lazy" />
              }
              <h3 class="h6 mt-2">{{ product.name }}</h3>
            </a>
            <p>{{ product.price | vnd }}</p>
          </article>
        }
      </div>
    </section>
  `,
  styles: `
    .product-rail { scroll-snap-type: x mandatory; }
    article { flex: 0 0 clamp(10rem, 23vw, 17rem); scroll-snap-align: start; }
    img { aspect-ratio: 1; }
  `,
})
export class ProductRailComponent {
  readonly title = input.required<string>();
  readonly products = input.required<Product[]>();

  move(rail: HTMLElement, direction: number) {
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    rail.scrollBy({ left: rail.clientWidth * direction, behavior: reducedMotion ? 'instant' : 'smooth' });
  }
}
