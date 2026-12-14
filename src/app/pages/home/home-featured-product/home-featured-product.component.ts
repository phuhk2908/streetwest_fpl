import { ChangeDetectionStrategy, Component, Input } from '@angular/core';
import { Router } from '@angular/router';
import { OwlOptions } from "ngx-owl-carousel-o";
import { Product } from 'src/app/interface/product';

@Component({
  standalone: false,
  changeDetection: ChangeDetectionStrategy.Eager,
  selector: 'app-home-featured-product',
  templateUrl: './home-featured-product.component.html',
  styleUrls: ['./home-featured-product.component.scss']
})
export class HomeFeaturedProductComponent {
  constructor(private route: Router) { }
  @Input() productsFeature: Product[] = [];
  customOptions: OwlOptions = {
    loop: true,
    mouseDrag: true,
    touchDrag: true,
    pullDrag: true,
    dots: false,
    navSpeed: 1000,
    navText: ['<i class="fa-solid fa-chevron-left fa-2xl"></i>', '<i class="fa-solid fa-chevron-right fa-2xl"></i>'],
    responsive: {
      0: {
        items: 1,
      },
      400: {
        items: 2,
      },
      740: {
        items: 3,
      },
      940: {
        items: 4,
      },
    },
    nav: true,
    margin: 20
  };
  gotoShop(name: string) {
    this.route.navigate([`product/${name}`])
  }
}
