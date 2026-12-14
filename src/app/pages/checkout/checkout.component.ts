import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { MessageService } from 'primeng/api';
import { CartService } from 'src/app/core/services/cart.service';
import { CheckoutRecovery, CheckoutQuote, Receipt } from 'src/app/interface/order';
import { BreadcrumbComponent } from '../../components/breadcrumb/breadcrumb.component';
import { VndPipe } from '../../core/pipe/vnd.pipe';

@Component({
  selector: 'app-checkout',
  templateUrl: './checkout.component.html',
  styleUrl: './checkout.component.scss',
  imports: [BreadcrumbComponent, ReactiveFormsModule, RouterLink, VndPipe],
})
export class CheckoutComponent implements OnInit {
  private readonly formBuilder = inject(FormBuilder);
  readonly cart = inject(CartService);
  private readonly messages = inject(MessageService);
  private readonly quote = signal<CheckoutQuote | null>(null);
  readonly currentQuote = computed(() => {
    const quote = this.quote();
    return quote && this.cart.matchesCart(quote) ? quote : null;
  });
  readonly totals = computed(() => this.currentQuote() ?? this.cart.totals());
  readonly receipt = signal<Receipt | null>(null);
  readonly busy = signal(false);
  readonly recoveryNeeded = signal(false);
  readonly formCheckout = this.formBuilder.nonNullable.group({
    fullName: ['', [Validators.required, Validators.maxLength(120)]],
    phone: ['', [Validators.required, Validators.maxLength(32)]],
    address: ['', [Validators.required, Validators.maxLength(300)]],
    city: ['', [Validators.required, Validators.maxLength(120)]],
  });

  ngOnInit() {
    void this.recover();
  }

  async order() {
    if (this.busy() || this.receipt() || this.formCheckout.invalid || !this.cart.items().length) return;
    this.busy.set(true);
    try {
      const result = await this.cart.createOrder(this.formCheckout.getRawValue(), this.currentQuote());
      this.recoveryNeeded.set(false);
      if (!('kind' in result)) {
        this.receipt.set(result);
      } else if (result.kind === 'price-changed') {
        this.quote.set(result.quote);
      } else {
        this.handleRecovery(result);
      }
    } catch (error) {
      this.recoveryNeeded.set(true);
      const code = (error as { code?: string }).code;
      const detail = code === 'functions/failed-precondition'
        ? 'Sản phẩm không còn đủ số lượng hoặc phiên đặt hàng đã kết thúc.'
        : code === 'functions/resource-exhausted'
          ? 'Có quá nhiều yêu cầu. Vui lòng chờ một chút rồi thử lại.'
          : 'Chưa thể xác nhận kết quả. Hãy kiểm tra đơn hàng trước khi đặt lại.';
      this.messages.add({ severity: 'error', detail });
    } finally {
      this.busy.set(false);
    }
  }

  async recover() {
    if (this.busy() || this.receipt()) return;
    this.busy.set(true);
    try {
      const result = await this.cart.recoverPendingOrder();
      this.recoveryNeeded.set(false);
      if (result) this.handleRecovery(result);
    } catch {
      this.recoveryNeeded.set(true);
      this.messages.add({ severity: 'error', detail: 'Chưa kiểm tra được đơn hàng trước. Vui lòng thử lại.' });
    } finally {
      this.busy.set(false);
    }
  }

  private handleRecovery(result: CheckoutRecovery) {
    this.quote.set(null);
    if (result.kind === 'placed') {
      this.receipt.set(result.receipt);
      return;
    }
    this.messages.add({
      severity: 'info',
      detail: result.kind === 'released'
        ? 'Lần đặt trước chưa tạo đơn. Bạn có thể kiểm tra giỏ hàng và đặt lại.'
        : 'Đơn hàng trước đã được xóa. Vui lòng kiểm tra lịch sử đơn hàng.',
    });
  }
}
