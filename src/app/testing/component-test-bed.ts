import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { MessageService, ConfirmationService } from 'primeng/api';
import { of } from 'rxjs';
import { vi } from 'vitest';
import { routes } from '../app.routes';
import { AuthService } from '../core/services/auth/auth.service';
import { CartService } from '../core/services/cart.service';
import { OrderService } from '../core/services/order.service';
import { ProductService } from '../core/services/product.services';
import { Product } from '../interface/product';

const product: Product = {
  id: 'sample', name: 'Sample product', price: 100000, img: [], idCategory: 'sample', date: '', size: {},
};

export function configureComponentTestBed() {
  vi.spyOn(window, 'scrollTo').mockImplementation(() => {});
  TestBed.configureTestingModule({ providers: [provideRouter(routes), MessageService, ConfirmationService] });
  TestBed.overrideProvider(AuthService, {
    useValue: { userData: null, isLoggedIn: false, getCurrentUser: async () => null, isAdmin: async () => false },
  });
  TestBed.overrideProvider(CartService, {
    useValue: { items: signal([]), totals: signal({ subtotal: 0, shipping: 0, total: 0 }) },
  });
  TestBed.overrideProvider(OrderService, { useValue: { getOrderByIDUser: async () => [] } });
  TestBed.overrideProvider(ProductService, {
    useValue: {
      getProduct: () => of([]), getAllCategory: () => of([]),
      getProductBySlug: async () => product,
      getHomeProducts: async () => ({ newest: [product], featured: [product] }),
    },
  });
}
