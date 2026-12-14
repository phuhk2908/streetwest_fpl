import { ChangeDetectionStrategy, Component } from '@angular/core';
import { AuthService } from 'src/app/core/services/auth/auth.service';
import { OrderService } from 'src/app/core/services/order.service';

@Component({
  standalone: false,
  changeDetection: ChangeDetectionStrategy.Eager,
  selector: 'app-account-order',
  templateUrl: './account-order.component.html',
  styleUrls: ['./account-order.component.scss'],
})
export class AccountOrderComponent {
  orderItem: any;
  orderList: any[] = [];
  constructor(private orderService: OrderService, private authService: AuthService) {}
  ngOnInit() {
    this.fetchOrderList();
  }
  async fetchOrderList() {
    const user = await this.authService.getCurrentUser();
    if (user) {
      this.orderList = await this.orderService.getOrderByIDUser(user.uid);
    }
  }
  getDetailOrder(id: string) {
    this.orderService.getIdDetailOrder(id).subscribe((data) => {
      this.orderItem = data;
      this.orderItem = {
        ...this.orderItem,
        total: this.orderList.find((el) => el.idOrder === id).total,
      };
    });
  }
}
