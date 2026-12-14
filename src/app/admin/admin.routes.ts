import { Routes } from '@angular/router';

export const adminRoutes: Routes = [
  { path: '', loadComponent: () => import('./pages/admin/admin.component').then(m => m.AdminComponent) },
  { path: 'product', loadComponent: () => import('./pages/admin/admin-product/admin-product.component').then(m => m.AdminProductComponent) },
  { path: 'blog', loadComponent: () => import('./pages/admin/admin-blog/admin-blog.component').then(m => m.AdminBlogComponent) },
  { path: 'order', loadComponent: () => import('./pages/admin/admin-order/admin-order.component').then(m => m.AdminOrderComponent) },
  { path: 'account', loadComponent: () => import('./pages/admin/admin-account/admin-account.component').then(m => m.AdminAccountComponent) },
  { path: 'comments', loadComponent: () => import('./pages/admin/admin-comments/admin-comments.component').then(m => m.AdminCommentsComponent) },
];
