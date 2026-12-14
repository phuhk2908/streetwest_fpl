import { Component, OnInit } from '@angular/core';
import { AuthService } from '../../core/services/auth/auth.service';
import { RouterLink } from '@angular/router';

@Component({
  selector: 'app-sidebar-admin',
  templateUrl: './sidebar-admin.component.html',
  styleUrls: ['./sidebar-admin.component.scss'],
  imports: [RouterLink],
})
export class SidebarAdminComponent implements OnInit {
  constructor(public authService: AuthService) {}

  ngOnInit() {}
}
