import { CanActivate, Router, UrlTree } from '@angular/router';
import { Injectable } from '@angular/core';
import { AuthService } from "../services/auth/auth.service";

@Injectable()
export class AuthAdminGuard implements CanActivate {
  constructor(private authService: AuthService, private router: Router) { }

  async canActivate(): Promise<boolean | UrlTree> {
    const isAdmin = await this.authService.isAdmin().catch(() => false);
    return isAdmin || this.router.createUrlTree(['/shop']);
  }
}
