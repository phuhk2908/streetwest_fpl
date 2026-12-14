import { TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { vi } from 'vitest';
import { AppComponent } from './app.component';
import { AuthAdminGuard } from './core/guard/auth-admin.guard';
import { configureComponentTestBed } from './testing/component-test-bed';

describe('AppComponent', () => {
  beforeEach(() => configureComponentTestBed());
  afterEach(() => vi.restoreAllMocks());

  it('renders the storefront shell', () => {
    const fixture = TestBed.createComponent(AppComponent);
    fixture.detectChanges();
    const host = fixture.nativeElement as HTMLElement;
    expect(host.querySelector('app-header')).toBeTruthy();
    expect(host.querySelector('router-outlet')).toBeTruthy();
    expect(host.querySelector('app-footer')).toBeTruthy();
  });

  it('guards the lazy admin route and its children', async () => {
    const router = TestBed.inject(Router);
    const admin = router.config.find(route => route.path === 'admin');
    expect(admin?.loadChildren).toBeTruthy();
    expect(admin?.canActivateChild).toContain(AuthAdminGuard);
    expect(await TestBed.inject(AuthAdminGuard).canActivateChild()).toEqual(router.parseUrl('/admin/login'));
  });
});
