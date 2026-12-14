import { Component } from '@angular/core';
import { AdminSidebarComponent } from '../../../../components/admin-sidebar/admin-sidebar.component';
import { AdminHeaderComponent } from '../../../../components/admin-header/admin-header.component';
import { FormsModule } from '@angular/forms';

@Component({
  selector: 'app-admin-account',
  templateUrl: './admin-account.component.html',
  styleUrls: ['./admin-account.component.scss'],
  imports: [AdminSidebarComponent, AdminHeaderComponent, FormsModule],
})
export class AdminAccountComponent {}
