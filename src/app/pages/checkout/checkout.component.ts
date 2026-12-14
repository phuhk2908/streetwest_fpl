import { Component, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { MessageService } from 'primeng/api';
import { CartService } from 'src/app/core/services/cart.service';
import { Receipt } from 'src/app/interface/order';
import { BreadcrumbComponent } from '../../components/breadcrumb/breadcrumb.component';
import { VndPipe } from '../../core/pipe/format.pipe';

@Component({
  selector: 'app-checkout',
  templateUrl: './checkout.component.html',
  styleUrl: './checkout.component.scss',
  imports: [BreadcrumbComponent, ReactiveFormsModule, RouterLink, VndPipe],
})
export class CheckoutComponent {
  private readonly formBuilder = inject(FormBuilder);
  readonly cart = inject(CartService);
  private readonly messages = inject(MessageService);
  readonly receipt = signal<Receipt | null>(null);
  readonly busy = signal(false);
  readonly formCheckout = this.formBuilder.nonNullable.group({
    fullName: ['', [Validators.required, Validators.maxLength(120)]],
    phone: ['', [Validators.required, Validators.maxLength(32)]],
    address: ['', [Validators.required, Validators.maxLength(300)]],
    city: ['', [Validators.required, Validators.maxLength(120)]],
  });

  async order() {
    if (this.busy() || this.receipt() || this.formCheckout.invalid || !this.cart.items().length) return;
    this.busy.set(true);
    try {
      this.receipt.set(await this.cart.createOrder(this.formCheckout.getRawValue()));
    } catch (error) {
      const outOfStock = (error as { code?: string }).code === 'functions/failed-precondition';
      this.messages.add({ severity: 'error', detail: outOfStock
        ? 'Sản phẩm đã hết hàng hoặc số lượng không còn đủ.'
        : 'Không thể xác nhận đơn hàng. Vui lòng thử lại.' });
    } finally {
      this.busy.set(false);
    }
  }
}
