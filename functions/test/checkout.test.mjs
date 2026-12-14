import assert from 'node:assert/strict';
import { test } from 'node:test';
import { placeOrder } from '../checkout.mjs';

const billing = { fullName: 'Example Customer', phone: '0900000000', address: 'Example Street', city: 'Example City' };
const request = (requestId, items = [{ productId: 'shirt', size: 'M', quantity: 1 }]) =>
  ({ requestId, items, billing, total: 1 });

function fixture(stock = 2) {
  const store = new Map([['products/shirt', { name: 'Shirt', price: '300000', img: [], size: { M: { amount: stock, sold: 0 }, L: { amount: 1, sold: 0 } } }]]);
  const snapshot = (ref) => ({ id: ref.id, exists: store.has(ref.path), data: () => store.get(ref.path) });
  return {
    store,
    doc(path) { return { id: path.split('/').at(-1), path }; },
    async runTransaction(run) {
      const writes = [];
      const tx = {
        get: async ref => snapshot(ref),
        getAll: async (...refs) => refs.map(snapshot),
        create: (ref, data) => writes.push(() => store.set(ref.path, data)),
        update: (ref, data) => writes.push(() => store.set(ref.path, { ...store.get(ref.path), ...data })),
      };
      const received = await run(tx);
      writes.forEach(write => write());
      return received;
    },
  };
}

test('checkout uses stored prices, returns the same receipt on retry, and decrements stock once', async () => {
  const db = fixture(1);
  const data = request('example-checkout-request-12345');
  const receipt = await placeOrder(db, 'customer', data);
  assert.equal(receipt.subtotal, 300000);
  assert.equal(receipt.shipping, 15000);
  assert.equal(receipt.total, 315000);
  assert.deepEqual(await placeOrder(db, 'customer', data), receipt);
  assert.equal(db.store.get('products/shirt').size.M.amount, 0);
  await assert.rejects(placeOrder(db, 'customer', request('different-checkout-request-54321')), { code: 'failed-precondition' });
});

test('stock changes for different sizes are committed together', async () => {
  const db = fixture();
  const receipt = await placeOrder(db, 'customer', request('example-multi-size-1234567', [
    { productId: 'shirt', size: 'M', quantity: 1 },
    { productId: 'shirt', size: 'M', quantity: 1 },
    { productId: 'shirt', size: 'L', quantity: 1 },
  ]));
  assert.equal(receipt.items.length, 2);
  assert.equal(receipt.shipping, 0);
  assert.deepEqual(db.store.get('products/shirt').size, { M: { amount: 0, sold: 2 }, L: { amount: 0, sold: 1 } });
});
