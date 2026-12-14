import { Component, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { CartService } from 'src/app/core/services/cart.service';
import { BreadcrumbComponent } from '../../components/breadcrumb/breadcrumb.component';
import { VndPipe } from '../../core/pipe/format.pipe';

@Component({
  selector: 'app-cart',
  templateUrl: './cart.component.html',
  styleUrl: './cart.component.scss',
  imports: [BreadcrumbComponent, RouterLink, VndPipe],
})
export class CartComponent {
  readonly cart = inject(CartService);
  readonly count = computed(() => this.cart.items().reduce((sum, line) => sum + line.quantity, 0));
}
