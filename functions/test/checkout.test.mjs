import assert from 'node:assert/strict';
import { test } from 'node:test';
import { placeOrder, resolveCheckout } from '../checkout.mjs';

const billing = { fullName: 'Example Customer', phone: '0900000000', address: 'Example Street', city: 'Example City' };
const line = (size, quantity = 1, expectedUnitPrice = 300000) => ({ productId: 'shirt', size, quantity, expectedUnitPrice });

function request(requestId, items = [line('M')], expectedTotal = 315000) {
  return { requestId, items, billing, expectedTotal };
}

function fixture(stock = 2) {
  const store = new Map([['products/shirt', { name: 'Shirt', price: '300000', img: [], size: { M: { amount: stock, sold: 0 }, L: { amount: 1, sold: 0 } } }]]);
  const snapshot = (ref) => ({ id: ref.id, exists: store.has(ref.path), data: () => store.get(ref.path) });
  return {
    store,
    doc(path) { return { id: path.split('/').at(-1), path }; },
    async runTransaction(run) {
      const writes = [];
      const write = (ref, data) => writes.push(() => store.set(ref.path, data));
      const tx = {
        get: async ref => snapshot(ref),
        getAll: async (...refs) => refs.map(snapshot),
        set: write,
        create: write,
        update: (ref, data) => writes.push(() => store.set(ref.path, { ...store.get(ref.path), ...data })),
      };
      const received = await run(tx);
      writes.forEach(apply => apply());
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
    line('M'), line('M'), line('L'),
  ], 900000));
  assert.equal(receipt.items.length, 2);
  assert.equal(receipt.shipping, 0);
  assert.deepEqual(db.store.get('products/shirt').size, { M: { amount: 0, sold: 2 }, L: { amount: 0, sold: 1 } });
});

test('changed prices require confirmation without reserving stock or creating an order', async () => {
  const db = fixture(1);
  const product = db.store.get('products/shirt');
  product.price = 310000;
  const changed = await placeOrder(db, 'customer', request('original-displayed-price-12345'));
  assert.equal(changed.kind, 'price-changed');
  assert.equal(changed.quote.total, 310000);
  assert.equal(product.size.M.amount, 1);
  assert.equal([...db.store.keys()].some(path => path.startsWith('order/')), false);

  product.price = 320000;
  const changedAgain = await placeOrder(db, 'customer', request('first-revised-price-12345', [line('M', 1, 310000)], 310000));
  assert.equal(changedAgain.quote.total, 320000);
  const receipt = await placeOrder(db, 'customer', request('second-revised-price-12345', [line('M', 1, 320000)], 320000));
  assert.equal(receipt.total, 320000);
  assert.equal(db.store.get('products/shirt').size.M.amount, 0);
});

test('a matching total does not hide changes in item prices', async () => {
  const db = fixture();
  const changed = await placeOrder(db, 'customer', request('matching-total-checkout-12345', [
    line('M', 1, 275000), line('L', 1, 325000),
  ], 600000));
  assert.equal(changed.kind, 'price-changed');
  assert.deepEqual(changed.quote.items.map(item => item.price), [300000, 300000]);
});

test('recovery returns the receipt without requiring the original billing data', async () => {
  const db = fixture();
  const data = request('saved-checkout-request-12345');
  const receipt = await placeOrder(db, 'customer', data);
  assert.deepEqual(await resolveCheckout(db, 'customer', data.requestId), { kind: 'placed', receipt });
  assert.deepEqual(await resolveCheckout(db, 'different-customer', data.requestId), { kind: 'released' });
  assert.equal(db.store.get('products/shirt').size.M.amount, 1);
});

test('recovery closes an incomplete attempt against late submissions', async () => {
  const db = fixture(1);
  const delayed = request('interrupted-checkout-12345');
  assert.deepEqual(await resolveCheckout(db, 'customer', delayed.requestId), { kind: 'released' });
  await assert.rejects(placeOrder(db, 'customer', delayed), { code: 'failed-precondition' });
  assert.equal(db.store.get('products/shirt').size.M.amount, 1);
  const next = await placeOrder(db, 'customer', request('replacement-checkout-12345'));
  assert.equal(next.total, 315000);
});

test('rate limits count unsuccessful requests, leave known attempts readable, and reset per minute', async () => {
  const db = fixture(1);
  const now = () => 120;
  const data = request('success-before-limit-12345');
  const saved = await placeOrder(db, 'customer', data, now);
  for (let i = 0; i < 11; i++) {
    await assert.rejects(placeOrder(db, 'customer', request(`out-of-stock-request-${i}`), now), { code: 'failed-precondition' });
  }
  await assert.rejects(placeOrder(db, 'customer', request('too-many-attempts-12345'), now), { code: 'resource-exhausted' });
  assert.deepEqual(await placeOrder(db, 'customer', data, now), saved);
  assert.deepEqual(await resolveCheckout(db, 'customer', data.requestId, now), { kind: 'placed', receipt: saved });
  await assert.rejects(placeOrder(db, 'customer', request('in-the-next-minute-12345'), () => 180), { code: 'failed-precondition' });
});
