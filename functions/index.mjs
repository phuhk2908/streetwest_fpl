import { initializeApp } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';
import { onCall, HttpsError } from 'firebase-functions/v2/https';
import { defineBoolean } from 'firebase-functions/params';
import { isDocumentId, placeOrder, resolveCheckout } from './checkout.mjs';

initializeApp();
const db = getFirestore();

const enforceAppCheck = defineBoolean('CHECKOUT_ENFORCE_APP_CHECK', { default: false });

function checkoutUser({ auth, app }) {
  if (!auth) throw new HttpsError('unauthenticated', 'Sign in to use checkout.');
  // The callable SDK populates request.app only after it verifies the token.
  // Read the parameter here so CLI discovery does not evaluate it at deploy time.
  if (enforceAppCheck.value() && !app) {
    throw new HttpsError('permission-denied', 'This checkout requires a verified app.');
  }
  return auth.uid;
}

export const checkout = onCall(async (request) => {
  return placeOrder(db, checkoutUser(request), request.data);
});

export const recoverCheckout = onCall(async (request) => {
  return resolveCheckout(db, checkoutUser(request), request.data?.requestId);
});

// Authorize against the order header so legacy detail documents without an owner still work.
export const getOrderDetails = onCall(async ({ auth, data }) => {
  if (!auth) throw new HttpsError('unauthenticated', 'Sign in to view your orders.');
  if (!isDocumentId(data?.orderId)) throw new HttpsError('invalid-argument', 'Invalid order.');
  const order = (await db.doc(`order/${data.orderId}`).get()).data();
  if (!order || (order.userID !== auth.uid &&
      (await db.doc(`users/${auth.uid}`).get()).data()?.role !== 1)) {
    throw new HttpsError('not-found', 'Order not found.');
  }
  if (!isDocumentId(order.idOrder)) throw new HttpsError('not-found', 'Order details not found.');
  const detail = await db.doc(`orderDetail/${order.idOrder}`).get();
  if (!detail.exists) throw new HttpsError('not-found', 'Order details not found.');
  return { cart: detail.data().cart, total: order.total, subtotal: order.subtotal ?? null, shipping: order.shipping ?? null };
});

export const removeOrder = onCall(async ({ auth, data }) => {
  if (!auth) throw new HttpsError('unauthenticated', 'Sign in to manage orders.');
  if (!isDocumentId(data?.orderId)) throw new HttpsError('invalid-argument', 'Invalid order.');
  const orderRef = db.doc(`order/${data.orderId}`);
  await db.runTransaction(async tx => {
    const profile = await tx.get(db.doc(`users/${auth.uid}`));
    if (profile.data()?.role !== 1) throw new HttpsError('permission-denied', 'Admin access required.');
    const order = (await tx.get(orderRef)).data();
    if (!order) return;
    if (isDocumentId(order.idOrder)) tx.delete(db.doc(`orderDetail/${order.idOrder}`));
    if (order.fingerprint) tx.set(db.doc(`removedOrders/${data.orderId}`), { removed: true });
    tx.delete(orderRef);
  });
  return { removed: true };
});
