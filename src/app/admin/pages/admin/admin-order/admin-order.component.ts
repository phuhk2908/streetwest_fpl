import { Component, inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { ConfirmationService, MessageService } from 'primeng/api';
import { ConfirmDialog } from 'primeng/confirmdialog';
import { Drawer } from 'primeng/drawer';
import { Select } from 'primeng/select';
import { Table } from 'primeng/table';
import { catchError, of } from 'rxjs';
import { OrderService } from 'src/app/core/services/order.service';
import { Order, OrderDetails } from 'src/app/interface/order';
import { AdminHeaderComponent } from '../../../../components/admin-header/admin-header.component';
import { AdminSidebarComponent } from '../../../../components/admin-sidebar/admin-sidebar.component';
import { VndPipe } from '../../../../core/pipe/vnd.pipe';

@Component({
  selector: 'app-admin-order',
  templateUrl: './admin-order.component.html',
  styleUrl: './admin-order.component.scss',
  imports: [AdminHeaderComponent, AdminSidebarComponent, VndPipe, FormsModule, Select, Table, ConfirmDialog, Drawer],
})
export class AdminOrderComponent {
  private readonly ordersApi = inject(OrderService);
  private readonly messages = inject(MessageService);
  private readonly confirmation = inject(ConfirmationService);
  readonly selected = signal<Order | null>(null);
  readonly detail = signal<OrderDetails | null>(null);
  readonly failed = signal(false);
  readonly busy = signal(false);
  private request = 0;
  readonly orders = toSignal(this.ordersApi.getOrders().pipe(catchError(() => {
    this.messages.add({ severity: 'error', detail: 'Không thể tải đơn hàng.' });
    return of<Order[]>([]);
  })), { initialValue: [] as Order[] });
  readonly statuses = [
    { label: 'Đơn hàng mới', value: 0 }, { label: 'Đang giao hàng', value: 1 },
    { label: 'Xác nhận', value: 2 }, { label: 'Hoàn tất', value: 3 },
  ];

  async show(order: Order) {
    const request = ++this.request;
    this.selected.set(order);
    this.detail.set(null);
    this.failed.set(false);
    try {
      const detail = await this.ordersApi.getDetails(order.id);
      if (request === this.request) this.detail.set(detail);
    } catch {
      if (request === this.request) this.failed.set(true);
    }
  }

  async updateStatus(order: Order, status: number) {
    if (this.busy() || order.status === status) return;
    this.busy.set(true);
    try { await this.ordersApi.updateStatus(order.id, status); }
    catch { this.messages.add({ severity: 'error', detail: 'Không thể đổi trạng thái đơn hàng.' }); }
    finally { this.busy.set(false); }
  }

  remove(id: string) {
    this.confirmation.confirm({
      message: 'Xóa đơn hàng này?',
      accept: async () => {
        try { await this.ordersApi.delOrder(id); }
        catch { this.messages.add({ severity: 'error', detail: 'Không thể xóa đơn hàng.' }); }
      },
    });
  }
}
