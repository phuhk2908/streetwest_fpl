import { randomUUID } from 'node:crypto';
import { test, expect } from '@playwright/test';
import { initializeTestEnvironment } from '@firebase/rules-unit-testing';
import { doc, setDoc, updateDoc } from 'firebase/firestore';
import { buildSearchGrams } from '../../functions/catalog-search.mjs';

const projectId = 'demo-streetwest';
const id = randomUUID().slice(0, 8);
const categoryId = `e2e-category-${id}`;
const productId = `e2e-product-${id}`;
const slug = `e2e-shirt-${id}`;
const name = `Áo kiểm thử ${id}`;
const buyer = `buyer-${id}@example.test`;
const recoveryBuyer = `recovery-${id}@example.test`;
const admin = `admin-${id}@example.test`;
const password = 'example-password-410';

async function createEmulatorUser(email: string) {
  const response = await fetch('http://127.0.0.1:9099/identitytoolkit.googleapis.com/v1/accounts:signUp?key=demo-api-key', {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password, returnSecureToken: true }),
  });
  expect(response.ok).toBeTruthy();
  return (await response.json()).localId as string;
}

test.beforeAll(async () => {
  const buyerId = await createEmulatorUser(buyer);
  const recoveryBuyerId = await createEmulatorUser(recoveryBuyer);
  const adminId = await createEmulatorUser(admin);
  const fixture = await initializeTestEnvironment({ projectId, firestore: { host: '127.0.0.1', port: 8080 } });
  try {
    await fixture.withSecurityRulesDisabled(async context => {
      const db = context.firestore();
      await Promise.all([
        setDoc(doc(db, 'category', categoryId), { name: 'Danh mục kiểm thử', slug: categoryId, thumbnail: '/favicon.ico' }),
        setDoc(doc(db, 'products', productId), {
          name, price: 120000, size: { M: { sold: 0, amount: 4 } }, idCategory: categoryId,
          slug, img: [], date: '2026-12-14', feature: '1', searchGrams: buildSearchGrams(name),
        }),
        setDoc(doc(db, 'products', `e2e-decoy-${id}`), {
          name: 'Áo kiểm hàng', price: 110000, size: { M: { sold: 0, amount: 4 } }, idCategory: categoryId,
          slug: `e2e-decoy-${id}`, img: [], date: '2026-12-14', searchGrams: buildSearchGrams('Áo kiểm hàng'),
        }),
        ...Array.from({ length: 10 }, (_, index) => {
          const sample = `Áo mẫu ${index + 1} kiểm thử ${id}`;
          const sampleId = `e2e-search-${id}-${index + 1}`;
          return setDoc(doc(db, 'products', sampleId), {
            name: sample, price: 140000 + index, size: { M: { sold: 0, amount: 4 } }, idCategory: categoryId,
            slug: sampleId, img: [], date: '2026-12-14', searchGrams: buildSearchGrams(sample),
          });
        }),
        setDoc(doc(db, 'users', buyerId), { uid: buyerId }),
        setDoc(doc(db, 'users', recoveryBuyerId), { uid: recoveryBuyerId }),
        setDoc(doc(db, 'users', adminId), { uid: adminId, role: 1 }),
      ]);
    });
  } finally {
    await fixture.cleanup();
  }
});

test('shows products and handles unknown product links', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { name, exact: true }).first()).toBeVisible();
  await page.goto('/product/missing-e2e-product');
  await expect(page.getByText('Không tìm thấy sản phẩm.')).toBeVisible();
});

test('keyword search matches partial names without accents and paginates exact matches', async ({ page }) => {
  await page.goto(`/shop/${categoryId}?q=iem%20thu`);
  await expect(page.getByRole('heading', { name, exact: true })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Áo kiểm hàng', exact: true })).toHaveCount(0);
  await page.getByRole('button', { name: 'Trang sau' }).click();
  await expect(page.getByRole('heading', { name: `Áo mẫu 10 kiểm thử ${id}`, exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Trang trước' }).click();
  await expect(page.getByRole('heading', { name, exact: true })).toBeVisible();
});

async function prepareCheckout(page: import('@playwright/test').Page, email: string) {
  await page.goto('/sign-in');
  await page.getByLabel('Email', { exact: true }).fill(email);
  await page.getByLabel('Mật khẩu', { exact: true }).fill(password);
  await page.getByRole('button', { name: 'Đăng nhập', exact: true }).click();
  await expect(page).toHaveURL('/');
  await page.goto(`/product/${slug}`);
  await page.getByLabel('Kích cỡ').selectOption('M');
  await page.getByRole('button', { name: 'Thêm vào giỏ hàng' }).click();
  await page.goto('/checkout');
  await page.getByLabel('Họ và tên').fill('Khách kiểm thử');
  await page.getByLabel('Số điện thoại').fill('0900000000');
  await page.getByLabel('Địa chỉ').fill('Đường kiểm thử');
  await page.getByLabel('Thành phố').fill('Hồ Chí Minh');
}

test('customer reviews a changed price before the order is placed', async ({ page }) => {
  await prepareCheckout(page, buyer);
  const fixture = await initializeTestEnvironment({ projectId, firestore: { host: '127.0.0.1', port: 8080 } });
  try {
    await fixture.withSecurityRulesDisabled(context =>
      updateDoc(doc(context.firestore(), 'products', productId), { price: 130000 }),
    );
  } finally {
    await fixture.cleanup();
  }
  await page.getByRole('button', { name: 'Đặt hàng', exact: true }).click();
  await expect(page.getByText(/Giá hoặc phí giao hàng đã thay đổi/)).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Cảm ơn bạn đã đặt hàng' })).toHaveCount(0);
  await page.getByRole('button', { name: 'Xác nhận giá mới và đặt hàng' }).click();
  await expect(page.getByRole('heading', { name: 'Cảm ơn bạn đã đặt hàng' })).toBeVisible();
  await page.goto('/account/order');
  await page.getByRole('button', { name: 'Xem chi tiết' }).click();
  await expect(page.getByRole('dialog').getByText(name, { exact: false })).toBeVisible();
});

test('a lost checkout response is recovered even after editing the address', async ({ page }) => {
  await prepareCheckout(page, recoveryBuyer);
  const checkoutUrl = '**/demo-streetwest/us-central1/checkout';
  await page.route(checkoutUrl, async route => {
    if (route.request().method() !== 'POST') return route.continue();
    const saved = await route.fetch();
    expect(saved.ok()).toBeTruthy();
    await route.abort('failed');
  });
  await page.getByRole('button', { name: 'Đặt hàng', exact: true }).click();
  const recovery = page.getByRole('button', { name: 'Kiểm tra đơn hàng trước' });
  await expect(recovery).toBeVisible();
  await page.getByLabel('Địa chỉ').fill('Đường vừa sửa');
  await recovery.click();
  await expect(page.getByRole('heading', { name: 'Cảm ơn bạn đã đặt hàng' })).toBeVisible();
  await page.goto('/account/order');
  await expect(page.getByRole('button', { name: 'Xem chi tiết' })).toHaveCount(1);
});

test('signed-out visitors are redirected and admins can edit products', async ({ page }) => {
  await page.goto('/admin/product');
  await expect(page).toHaveURL('/admin/login');
  await page.getByLabel('Email', { exact: true }).fill(admin);
  await page.getByLabel('Mật khẩu', { exact: true }).fill(password);
  await page.getByRole('button', { name: 'Đăng nhập', exact: true }).click();
  await expect(page).toHaveURL('/admin');
  await page.goto('/admin/product');
  await page.getByRole('row', { name: new RegExp(name) }).getByRole('button', { name: 'Sửa' }).click();
  await expect(page.getByRole('dialog').getByLabel('Tên sản phẩm')).toHaveValue(name);
  await page.getByRole('dialog').getByLabel('Tên sản phẩm').fill(`${name} cập nhật`);
  await page.getByRole('dialog').getByRole('button', { name: 'Lưu sản phẩm' }).click();
  await expect(page.getByRole('dialog')).toBeHidden();
  await expect(page.getByRole('cell', { name: `${name} cập nhật` })).toBeVisible();
});

test('an admin can create a hidden blog post and publish it after editing', async ({ page }) => {
  const title = `Bài viết kiểm thử ${id}`;
  const image = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+j6ioAAAAASUVORK5CYII=', 'base64');
  await page.goto('/admin/login');
  await page.getByLabel('Email', { exact: true }).fill(admin);
  await page.getByLabel('Mật khẩu', { exact: true }).fill(password);
  await page.getByRole('button', { name: 'Đăng nhập', exact: true }).click();
  await expect(page).toHaveURL('/admin');
  await page.goto('/admin/blog');
  await page.getByRole('button', { name: 'Thêm mới' }).click();
  const dialog = page.getByRole('dialog');
  await dialog.getByLabel('Tiêu đề').fill(title);
  await dialog.getByLabel('Hiển thị bài viết').uncheck();
  await dialog.locator('input[type=file]').setInputFiles({ name: 'sample.png', mimeType: 'image/png', buffer: image });
  await dialog.getByRole('textbox', { name: 'Nội dung bài viết' }).fill('Nội dung kiểm thử');
  await dialog.getByRole('button', { name: 'Lưu bài viết' }).click();
  await expect(dialog).toBeHidden();
  await page.goto('/blog');
  await expect(page.getByRole('link', { name: title })).toHaveCount(0);
  await page.goto('/admin/blog');
  await page.getByRole('row', { name: new RegExp(title) }).getByRole('button', { name: 'Sửa' }).click();
  await expect(dialog.getByRole('textbox', { name: 'Nội dung bài viết' })).toHaveText('Nội dung kiểm thử');
  await dialog.getByLabel('Hiển thị bài viết').check();
  await dialog.getByRole('button', { name: 'Lưu bài viết' }).click();
  await expect(dialog).toBeHidden();
  await page.goto('/blog');
  await page.getByRole('link', { name: title }).click();
  await expect(page.getByText('Nội dung kiểm thử')).toBeVisible();
});
