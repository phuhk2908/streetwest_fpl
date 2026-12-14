import { Routes } from '@angular/router';
import { AuthGuard } from './core/guard/auth.guard';
import { AuthAdminGuard } from './core/guard/auth-admin.guard';
import { HomeComponent } from './pages/home/home.component';

const shop = () => import('./pages/shop/shop.component').then(m => m.ShopComponent);
const login = () => import('./pages/account/login/login.component').then(m => m.LoginComponent);
const profile = () => import('./pages/account/account-profile/account-profile.component').then(m => m.AccountProfileComponent);

export const routes: Routes = [
  { path: '', component: HomeComponent, data: { breadcrumb: 'Trang chủ' } },
  { path: 'home', redirectTo: '', pathMatch: 'full' },
  { path: 'shop', loadComponent: shop, data: { breadcrumb: 'Sản phẩm' } },
  { path: 'shop/:id', loadComponent: shop, data: { breadcrumb: 'Sản phẩm' } },
  { path: 'product/:id', loadComponent: () => import('./pages/product-detail/product-detail.component').then(m => m.ProductDetailComponent), data: { breadcrumb: 'Chi tiết sản phẩm' } },
  { path: 'blog', loadComponent: () => import('./pages/blog/blog.component').then(m => m.BlogComponent), data: { breadcrumb: 'Bài viết' } },
  { path: 'blog/:id', loadComponent: () => import('./pages/blog/blog-detail/blog-detail.component').then(m => m.BlogDetailComponent) },
  { path: 'contact', loadComponent: () => import('./pages/contact/contact.component').then(m => m.ContactComponent), data: { breadcrumb: 'Liên hệ' } },
  { path: 'about-us', loadComponent: () => import('./pages/about-us/about-us.component').then(m => m.AboutUsComponent), data: { breadcrumb: 'Về chúng tôi' } },
  { path: 'faq', loadComponent: () => import('./pages/faq/faq.component').then(m => m.FAQComponent), data: { breadcrumb: 'Câu hỏi thường gặp' } },
  { path: 'cart', loadComponent: () => import('./pages/cart/cart.component').then(m => m.CartComponent), data: { breadcrumb: 'Giỏ hàng' } },
  { path: 'wish', loadComponent: () => import('./pages/wishlist/wishlist.component').then(m => m.WishlistComponent), data: { breadcrumb: 'Danh sách yêu thích' } },
  {
    path: 'account',
    loadComponent: () => import('./pages/account/account.component').then(m => m.AccountComponent),
    canActivate: [AuthGuard],
    data: { breadcrumb: 'Tài khoản' },
    children: [
      { path: '', loadComponent: profile },
      { path: 'profile', loadComponent: profile },
      { path: 'address', loadComponent: () => import('./pages/account/account-address/account-address.component').then(m => m.AccountAddressComponent) },
      { path: 'order', loadComponent: () => import('./pages/account/account-order/account-order.component').then(m => m.AccountOrderComponent) },
      { path: 'nofications', loadComponent: () => import('./pages/account/account-notifications/account-notifications.component').then(m => m.AccountNotificationsComponent) },
    ],
  },
  { path: 'sign-in', loadComponent: login },
  { path: 'sign-up', loadComponent: () => import('./pages/account/register/register.component').then(m => m.RegisterComponent) },
  { path: 'forgot-password', loadComponent: () => import('./pages/account/forgot-password/forgot-password.component').then(m => m.ForgotPasswordComponent) },
  { path: 'verify-email-address', loadComponent: () => import('./pages/account/verify-email/verify-email.component').then(m => m.VerifyEmailComponent) },
  { path: 'checkout', loadComponent: () => import('./pages/checkout/checkout.component').then(m => m.CheckoutComponent), canActivate: [AuthGuard], data: { breadcrumb: 'Thanh toán', hideStorefront: true } },
  { path: 'dashboard', canActivate: [AuthAdminGuard], loadComponent: () => import('./admin/pages/admin/admin-dashboard/admin-dashboard.component').then(m => m.AdminDashboardComponent) },
  { path: 'admin/login', loadComponent: login, data: { admin: true, hideStorefront: true } },
  { path: 'admin/register', redirectTo: 'sign-up', pathMatch: 'full' },
  {
    path: 'admin',
    canActivateChild: [AuthAdminGuard],
    data: { hideStorefront: true },
    loadChildren: () => import('./admin/admin.routes').then(m => m.adminRoutes),
  },
  { path: '**', loadComponent: () => import('./pages/page-not-found/page-not-found.component').then(m => m.PageNotFoundComponent) },
];
