import { ChangeDetectionStrategy, Component, OnInit } from '@angular/core';
import { FormBuilder, FormGroup, Validators } from '@angular/forms';
import { MessageService } from 'primeng/api';
import { CartService } from 'src/app/core/services/cart.service';
import { firstValueFrom } from 'rxjs';
import { Product } from 'src/app/interface/product';

@Component({
  standalone: false,
  changeDetection: ChangeDetectionStrategy.Eager,
  selector: 'app-checkout',
  templateUrl: './checkout.component.html',
  styleUrls: ['./checkout.component.scss'],
})
export class CheckoutComponent implements OnInit {
  formCheckout!: FormGroup;
  total: number = 0;
  idOrder: string = '';
  isSubmit: boolean = false;
  isSubmitting = false;
  cartDetail: Product[] = [];
  constructor(
    private _fb: FormBuilder,
    private cartService: CartService,
    private messageService: MessageService
  ) {
    window.scrollTo(0, 0);
  }

  ngOnInit() {
    this.formCheckout = this._fb.group({
      fullName: ['', Validators.required],
      phone: ['', [Validators.required]],
      address: ['', Validators.required],
      city: ['', Validators.required],
      total: 0,
    });
    this.fetchCart();
  }

  fetchCart() {
    this.total = this.cartService.getTotalCart();
    this.formCheckout.patchValue({
      total: this.total,
    });
  }

  get f() {
    return this.formCheckout.controls;
  }

  async order() {
    if (this.isSubmitting || this.isSubmit || this.formCheckout.invalid) {
      return;
    }
    this.isSubmitting = true;
    try {
      const cart = await firstValueFrom(this.cartService.getCart());
      this.idOrder = await this.cartService.createOrder(this.formCheckout.value, cart);
      this.cartDetail = cart;
      this.isSubmit = true;
      this.cartService.removeAllProduct();
    } catch {
      this.messageService.add({
        severity: 'error',
        detail: 'Không thể đặt hàng. Vui lòng thử lại.',
      });
    } finally {
      this.isSubmitting = false;
    }
  }
}
