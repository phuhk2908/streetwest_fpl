import { Component, OnInit } from '@angular/core';
import { AuthService } from '../../core/services/auth/auth.service';
import { RouterLink } from '@angular/router';

@Component({
  selector: 'app-admin-sidebar',
  templateUrl: './admin-sidebar.component.html',
  styleUrls: ['./admin-sidebar.component.scss'],
  imports: [RouterLink],
})
export class AdminSidebarComponent implements OnInit {
  constructor(public authService: AuthService) {}

  ngOnInit() {}
}
