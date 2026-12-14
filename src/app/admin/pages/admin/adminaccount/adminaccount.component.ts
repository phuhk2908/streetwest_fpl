import { Component } from '@angular/core';
import { SidebarAdminComponent } from '../../../../components/sidebar-admin/sidebar-admin.component';
import { HeaderAdminComponent } from '../../../../components/header-admin/header-admin.component';
import { FormsModule } from '@angular/forms';

@Component({
  selector: 'app-adminaccount',
  templateUrl: './adminaccount.component.html',
  styleUrls: ['./adminaccount.component.scss'],
  imports: [SidebarAdminComponent, HeaderAdminComponent, FormsModule],
})
export class AdminaccountComponent {}
