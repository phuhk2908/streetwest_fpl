import { Injectable } from '@angular/core';
import { Product } from 'src/app/interface/product';
import { BehaviorSubject } from 'rxjs';
import {
  Firestore,
  collection,
  doc,
  FieldPath,
  increment,
  writeBatch,
} from '@angular/fire/firestore';
import moment from 'moment';
import { AuthService } from './auth/auth.service';
@Injectable({
  providedIn: 'root',
})
export class CartService {
  cartList: Product[] = [];
  productList = new BehaviorSubject<Product[]>([]);
  constructor(private firestore: Firestore, private authService: AuthService) {}
  getCart() {
    return this.productList.asObservable();
  }
  setCart() {
    this.productList.next(this.cartList);
  }
  addToCart(product: Product) {
    const isProduct = this.cartList.findIndex(
      (el) => el.id === product.id && el.sizeSelected === product.sizeSelected
    );
    if (isProduct == -1) {
      this.cartList.push({ ...product });
    } else {
      this.cartList[isProduct].quantity! += product.quantity!;
    }
    this.productList.next(this.cartList);
    this.getTotalCart();
  }
  getTotalCart() {
    const cost = this.cartList.reduce((acc, cur) => {
      return acc + cur.price * cur.quantity!;
    }, 0);
    return cost > 300000 ? cost : cost + 15000;
  }
  removeProduct(product: Product) {
    const index = this.cartList.findIndex((el) => el.id === product.id);
    this.cartList.splice(index, 1);
    this.productList.next(this.cartList);
  }
  removeAllProduct() {
    this.cartList = [];
    this.productList.next(this.cartList);
  }
  async createOrder(data: object, cart: Product[]) {
    const user = await this.authService.getCurrentUser();
    if (!user) {
      throw new Error('Sign in before placing an order.');
    }
    if (!cart.length) {
      throw new Error('The cart is empty.');
    }

    const order = doc(collection(this.firestore, 'order'));
    const detail = doc(collection(this.firestore, 'orderDetail'));
    const batch = writeBatch(this.firestore);
    batch.set(detail, { cart });
    batch.set(order, {
      ...data,
      date: moment().unix(),
      status: 0,
      idOrder: detail.id,
      userID: user.uid,
    });

    for (const { id, quantity, sizeSelected } of cart) {
      if (quantity == null || !Number.isSafeInteger(quantity) || quantity < 1 || !sizeSelected) {
        throw new Error('A cart item has an invalid size or quantity.');
      }
      batch.update(
        doc(this.firestore, 'products', id),
        new FieldPath('size', sizeSelected, 'amount'),
        increment(-quantity),
        new FieldPath('size', sizeSelected, 'sold'),
        increment(quantity)
      );
    }
    await batch.commit();
    return detail.id;
  }
}
