import { Injectable } from '@angular/core';
import { CanActivate, CanActivateChild, Router } from '@angular/router';
import { AuthService } from '../services/auth/auth.service';

@Injectable({ providedIn: 'root' })
export class AuthAdminGuard implements CanActivate, CanActivateChild {
  constructor(private authService: AuthService, private router: Router) {}

  async canActivate() {
    const user = await this.authService.getCurrentUser().catch(() => null);
    if (!user) return this.router.createUrlTree(['/admin/login']);
    const allowed = await this.authService.isAdmin().catch(() => false);
    return allowed || this.router.createUrlTree(['/shop']);
  }

  canActivateChild() {
    return this.canActivate();
  }
}
