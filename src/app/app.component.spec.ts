import { TestBed } from '@angular/core/testing';
import { Analytics } from '@angular/fire/analytics';
import { Router } from '@angular/router';
import { vi } from 'vitest';
import { AppComponent } from './app.component';
import { AuthAdminGuard } from './core/guard/auth-admin.guard';
import { configureComponentTestBed } from './testing/component-test-bed';

describe('AppComponent', () => {
  beforeEach(() => {
    configureComponentTestBed();
    TestBed.overrideProvider(Analytics, { useValue: {} });
    vi.spyOn(AppComponent.prototype, 'runMess').mockImplementation(() => {});
  });

  afterEach(() => vi.restoreAllMocks());

  it('should create the app', () => {
    const fixture = TestBed.createComponent(AppComponent);
    const app = fixture.componentInstance;
    expect(app).toBeTruthy();
  });

  it(`should have as title 'StreetWest'`, () => {
    const fixture = TestBed.createComponent(AppComponent);
    const app = fixture.componentInstance;
    expect(app.title).toEqual('StreetWest');
  });

  it('should render the storefront shell', () => {
    const fixture = TestBed.createComponent(AppComponent);
    fixture.detectChanges();
    const compiled = fixture.nativeElement as HTMLElement;
    expect(compiled.querySelector('app-header')).toBeTruthy();
    expect(compiled.querySelector('router-outlet')).toBeTruthy();
    expect(compiled.querySelector('app-footer')).toBeTruthy();
  });

  it('guards direct links to the admin screens', async () => {
    const router = TestBed.inject(Router);
    const adminPaths = ['admin/product', 'admin/blog', 'admin/order', 'admin/account', 'admin/comments'];
    for (const path of adminPaths) {
      expect(router.config.find((route) => route.path === path)?.canActivate).toContain(AuthAdminGuard);
    }
    expect(await TestBed.inject(AuthAdminGuard).canActivate()).toEqual(router.parseUrl('/shop'));
  });
});
