import { NgOptimizedImage } from '@angular/common';
import { Component, inject, signal } from '@angular/core';
import { RouterLink, RouterOutlet } from '@angular/router';
import { AuthService } from '../../core/services/auth/auth.service';

@Component({
  selector: 'app-account',
  templateUrl: './account.component.html',
  styleUrl: './account.component.scss',
  imports: [NgOptimizedImage, RouterLink, RouterOutlet],
})
export class AccountComponent {
  readonly auth = inject(AuthService);
  readonly show = signal(false);
}
