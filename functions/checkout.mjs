import { createHash } from 'node:crypto';
import { HttpsError } from 'firebase-functions/v2/https';

const invalid = (message) => new HttpsError('invalid-argument', message);
const unavailable = () => new HttpsError('failed-precondition', 'An item is unavailable.');
const digest = (value) => createHash('sha256').update(JSON.stringify(value)).digest('hex');
const unixSeconds = () => Math.floor(Date.now() / 1000);
const isMoney = (value) => Number.isSafeInteger(value) && value >= 0;

export const isDocumentId = (value) =>
  typeof value === 'string' && /^[A-Za-z0-9_-]{1,128}$/.test(value) && !/^__.*__$/.test(value);

function validateRequestId(requestId) {
  if (!isDocumentId(requestId) || requestId.length < 20) throw invalid('Invalid checkout request ID.');
}

function readBilling(value) {
  const limits = { fullName: 120, phone: 32, address: 300, city: 120 };
  const billing = {};
  for (const [field, maxLength] of Object.entries(limits)) {
    const input = value?.[field];
    if (typeof input !== 'string' || !input.trim() || input.trim().length > maxLength) {
      throw invalid('Enter complete shipping information.');
    }
    billing[field] = input.trim();
  }
  return billing;
}

function parseCheckout(data) {
  validateRequestId(data?.requestId);
  if (!Array.isArray(data.items) || !data.items.length || data.items.length > 100) {
    throw invalid('Invalid cart.');
  }

  const lines = new Map();
  const expectedPrices = new Map();
  for (const item of data.items) {
    if (!isDocumentId(item?.productId) || typeof item.size !== 'string' ||
        !/^[A-Za-z0-9_-]{1,24}$/.test(item.size) || !Number.isSafeInteger(item.quantity) || item.quantity < 1) {
      throw invalid('Invalid cart item.');
    }
    const key = `${item.productId}/${item.size}`;
    const quantity = (lines.get(key)?.quantity ?? 0) + item.quantity;
    if (!Number.isSafeInteger(quantity)) throw invalid('Invalid cart quantity.');
    if (expectedPrices.has(key) && expectedPrices.get(key) !== item.expectedUnitPrice) {
      throw invalid('Cart lines disagree on the displayed price.');
    }
    expectedPrices.set(key, item.expectedUnitPrice);
    lines.set(key, { productId: item.productId, size: item.size, quantity });
  }
  const items = [...lines.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([, item]) => item);
  return { items, billing: readBilling(data.billing), requestId: data.requestId, expectedPrices };
}

function integer(value) {
  if (typeof value === 'string' && /^\d+$/.test(value)) value = Number(value);
  return isMoney(value) ? value : null;
}

function calculateQuote(items, snapshots) {
  const products = new Map(snapshots.map((snapshot) => [snapshot.id, snapshot.data()]));
  const updates = new Map();
  const cart = [];
  let subtotal = 0;

  for (const { productId, size, quantity } of items) {
    const product = products.get(productId);
    const stock = product?.size && Object.hasOwn(product.size, size) ? product.size[size] : undefined;
    const price = integer(product?.price);
    const amount = integer(stock?.amount);
    const sold = integer(stock?.sold ?? 0);
    if (price === null || amount === null || sold === null || amount < quantity ||
        typeof product.name !== 'string' || !Number.isSafeInteger(sold + quantity)) {
      throw unavailable();
    }
    subtotal += price * quantity;
    if (!Number.isSafeInteger(subtotal)) throw invalid('The order total is too large.');
    const sizes = updates.get(productId) ?? { ...product.size };
    sizes[size] = { ...stock, amount: amount - quantity, sold: sold + quantity };
    updates.set(productId, sizes);
    const img = Array.isArray(product.img) ? product.img.filter((url) => typeof url === 'string').slice(0, 1) : [];
    cart.push({ id: productId, name: product.name, img, price, quantity, sizeSelected: size });
  }

  const shipping = subtotal > 300000 ? 0 : 15000;
  const total = subtotal + shipping;
  if (!Number.isSafeInteger(total)) throw invalid('The order total is too large.');
  return { updates, quote: { items: cart, subtotal, shipping, total } };
}

function orderRefs(db, uid, requestId) {
  const id = digest([uid, requestId]);
  return {
    id,
    order: db.doc(`order/${id}`),
    detail: db.doc(`orderDetail/${id}`),
    removed: db.doc(`removedOrders/${id}`),
    cancelled: db.doc(`cancelledCheckouts/${id}`),
  };
}

async function readReceipt(tx, refs, order) {
  const detail = await tx.get(refs.detail);
  if (!detail.exists) throw new HttpsError('internal', 'The stored receipt is unavailable.');
  return { id: refs.id, items: detail.data().cart, subtotal: order.subtotal, shipping: order.shipping, total: order.total };
}

// Counters use one document per account and operation. Completed or closed
// attempts remain readable after the limit is reached.
async function readRateSlot(tx, db, uid, operation, seconds) {
  const ref = db.doc(`checkoutRateLimits/${digest([uid, operation])}`);
  const saved = (await tx.get(ref)).data();
  const minute = Math.floor(seconds / 60);
  const count = saved?.minute === minute ? saved.count : 0;
  if (count >= 12) {
    throw new HttpsError('resource-exhausted', 'Too many checkout requests. Please try again shortly.');
  }
  return { ref, data: { minute, count: count + 1 } };
}

export async function placeOrder(db, uid, data, now = unixSeconds) {
  const { items, billing, requestId, expectedPrices } = parseCheckout(data);
  const fingerprint = digest({ items, billing });
  const refs = orderRefs(db, uid, requestId);
  const seconds = now();
  const productRefs = [...new Set(items.map(({ productId }) => productId))]
    .map((productId) => db.doc(`products/${productId}`));

  const result = await db.runTransaction(async (tx) => {
    const existing = await tx.get(refs.order);
    if (existing.exists) {
      const order = existing.data();
      if (order.fingerprint !== fingerprint) throw new HttpsError('already-exists', 'This checkout was already used.');
      return { value: await readReceipt(tx, refs, order) };
    }

    if ((await tx.get(refs.removed)).exists || (await tx.get(refs.cancelled)).exists) {
      throw new HttpsError('failed-precondition', 'This checkout is closed.');
    }
    if (!isMoney(data.expectedTotal) || [...expectedPrices.values()].some(price => !isMoney(price))) {
      throw invalid('The current checkout must confirm the displayed price. Reload the page and try again.');
    }

    const rate = await readRateSlot(tx, db, uid, 'submit', seconds);
    const snapshots = await tx.getAll(...productRefs);
    let pricing;
    try {
      pricing = calculateQuote(items, snapshots);
    } catch (error) {
      if (!(error instanceof HttpsError)) throw error;
      // Count requests for unavailable stock too, without modifying the cart.
      tx.set(rate.ref, rate.data);
      return { error };
    }

    const { quote, updates } = pricing;
    tx.set(rate.ref, rate.data);
    if (data.expectedTotal !== quote.total ||
        quote.items.some(item => item.price !== expectedPrices.get(`${item.id}/${item.sizeSelected}`))) {
      return { value: { kind: 'price-changed', quote } };
    }

    for (const productRef of productRefs) tx.update(productRef, { size: updates.get(productRef.id) });
    tx.create(refs.detail, { cart: quote.items, userID: uid });
    tx.create(refs.order, {
      ...billing, fingerprint, idOrder: refs.id, userID: uid, date: seconds, status: 0,
      subtotal: quote.subtotal, shipping: quote.shipping, total: quote.total,
    });
    return { value: { id: refs.id, ...quote } };
  });
  if (result.error) throw result.error;
  return result.value;
}

export async function resolveCheckout(db, uid, requestId, now = unixSeconds) {
  validateRequestId(requestId);
  const refs = orderRefs(db, uid, requestId);
  const seconds = now();
  return db.runTransaction(async (tx) => {
    const existing = await tx.get(refs.order);
    if (existing.exists) {
      return { kind: 'placed', receipt: await readReceipt(tx, refs, existing.data()) };
    }
    if ((await tx.get(refs.removed)).exists) return { kind: 'removed' };
    if ((await tx.get(refs.cancelled)).exists) return { kind: 'released' };

    // Atomically close the old attempt. A delayed request cannot place it
    // after the customer has been told it is safe to start a new order.
    const rate = await readRateSlot(tx, db, uid, 'recover', seconds);
    tx.set(rate.ref, rate.data);
    tx.create(refs.cancelled, { date: seconds });
    return { kind: 'released' };
  });
}
