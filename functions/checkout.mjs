import { createHash } from 'node:crypto';
import { HttpsError } from 'firebase-functions/v2/https';

const invalid = (message) => new HttpsError('invalid-argument', message);
const unavailable = () => new HttpsError('failed-precondition', 'An item is unavailable.');
const digest = (value) => createHash('sha256').update(JSON.stringify(value)).digest('hex');
export const isDocumentId = (value) =>
  typeof value === 'string' && /^[A-Za-z0-9_-]{1,128}$/.test(value) && !/^__.*__$/.test(value);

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
  if (!isDocumentId(data?.requestId) || data.requestId.length < 20 ||
      !Array.isArray(data.items) || !data.items.length || data.items.length > 100) {
    throw invalid('Invalid checkout request.');
  }

  const lines = new Map();
  for (const item of data.items) {
    if (!isDocumentId(item?.productId) || typeof item.size !== 'string' ||
        !/^[A-Za-z0-9_-]{1,24}$/.test(item.size) || !Number.isSafeInteger(item.quantity) || item.quantity < 1) {
      throw invalid('Invalid cart item.');
    }
    const key = `${item.productId}/${item.size}`;
    const quantity = (lines.get(key)?.quantity ?? 0) + item.quantity;
    if (!Number.isSafeInteger(quantity)) throw invalid('Invalid cart quantity.');
    lines.set(key, { productId: item.productId, size: item.size, quantity });
  }
  const items = [...lines.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([, item]) => item);
  return { items, billing: readBilling(data.billing), requestId: data.requestId };
}

function integer(value) {
  if (typeof value === 'string' && /^\d+$/.test(value)) value = Number(value);
  return Number.isSafeInteger(value) && value >= 0 ? value : null;
}

export async function placeOrder(db, uid, data, now = () => Math.floor(Date.now() / 1000)) {
  const { items, billing, requestId } = parseCheckout(data);
  const fingerprint = digest({ items, billing });
  const id = digest([uid, requestId]);
  const orderRef = db.doc(`order/${id}`);
  const detailRef = db.doc(`orderDetail/${id}`);
  const removedRef = db.doc(`removedOrders/${id}`);
  const productRefs = [...new Set(items.map(({ productId }) => productId))]
    .map((productId) => db.doc(`products/${productId}`));

  return db.runTransaction(async (tx) => {
    const existing = await tx.get(orderRef);
    if (existing.exists) {
      const order = existing.data();
      if (order.fingerprint !== fingerprint) throw new HttpsError('already-exists', 'This checkout was already used.');
      const detail = await tx.get(detailRef);
      if (!detail.exists) throw new HttpsError('internal', 'The stored receipt is unavailable.');
      return { id, items: detail.data().cart, subtotal: order.subtotal, shipping: order.shipping, total: order.total };
    }

    if ((await tx.get(removedRef)).exists) {
      throw new HttpsError('failed-precondition', 'This order was removed.');
    }
    const snapshots = await tx.getAll(...productRefs);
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
    for (const productRef of productRefs) tx.update(productRef, { size: updates.get(productRef.id) });
    tx.create(detailRef, { cart, userID: uid });
    tx.create(orderRef, { ...billing, fingerprint, idOrder: id, userID: uid, date: now(), status: 0, subtotal, shipping, total });
    return { id, items: cart, subtotal, shipping, total };
  });
}
