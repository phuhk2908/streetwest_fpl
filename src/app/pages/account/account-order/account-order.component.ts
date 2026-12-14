import { DatePipe } from '@angular/common';
import { Component, OnInit, inject, signal } from '@angular/core';
import { Dialog } from 'primeng/dialog';
import { AuthService } from 'src/app/core/services/auth/auth.service';
import { OrderService } from 'src/app/core/services/order.service';
import { Order, OrderDetails } from 'src/app/interface/order';
import { VndPipe } from '../../../core/pipe/format.pipe';

@Component({
  selector: 'app-account-order',
  templateUrl: './account-order.component.html',
  styleUrl: './account-order.component.scss',
  imports: [DatePipe, VndPipe, Dialog],
})
export class AccountOrderComponent implements OnInit {
  private readonly orders = inject(OrderService);
  private readonly auth = inject(AuthService);
  readonly orderList = signal<Order[]>([]);
  readonly detail = signal<OrderDetails | null>(null);
  readonly selected = signal<Order | null>(null);
  readonly loading = signal(true);
  readonly error = signal('');
  readonly detailError = signal('');
  private request = 0;

  async ngOnInit() {
    try {
      const user = await this.auth.getCurrentUser();
      if (user) this.orderList.set(await this.orders.getOrderByIDUser(user.uid));
    } catch {
      this.error.set('Không thể tải lịch sử đơn hàng.');
    } finally {
      this.loading.set(false);
    }
  }

  async getDetailOrder(order: Order) {
    const request = ++this.request;
    this.selected.set(order);
    this.detail.set(null);
    this.detailError.set('');
    try {
      const detail = await this.orders.getDetails(order.id);
      if (request === this.request) this.detail.set(detail);
    } catch {
      if (request === this.request) this.detailError.set('Không thể tải chi tiết đơn hàng.');
    }
  }
}
