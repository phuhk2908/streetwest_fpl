import { after, before, test } from 'node:test';
import { readFile } from 'node:fs/promises';
import { randomUUID } from 'node:crypto';
import { initializeTestEnvironment, assertFails, assertSucceeds } from '@firebase/rules-unit-testing';
import { collection, doc, getDoc, getDocs, query, setDoc, updateDoc, where } from 'firebase/firestore';
import { ref, uploadBytes } from 'firebase/storage';

const projectId = 'demo-streetwest';
let env;
before(async () => {
  env = await initializeTestEnvironment({
    projectId,
    firestore: { host: '127.0.0.1', port: 8080, rules: await readFile('firestore.rules', 'utf8') },
    storage: { host: '127.0.0.1', port: 9199, rules: await readFile('storage.rules', 'utf8') },
  });
  await env.withSecurityRulesDisabled(async context => {
    const db = context.firestore();
    await Promise.all([
      setDoc(doc(db, 'users/admin-fixture'), { uid: 'admin-fixture', role: 1 }),
      setDoc(doc(db, 'users/customer-fixture'), { uid: 'customer-fixture' }),
      setDoc(doc(db, 'order/order-rules-fixture'), { userID: 'customer-fixture', status: 0 }),
      setDoc(doc(db, 'orderDetail/legacy-rules-fixture'), { cart: [] }),
      setDoc(doc(db, 'blog/published-fixture'), { block: true }),
      setDoc(doc(db, 'blog/draft-fixture'), { block: false }),
      setDoc(doc(db, 'products/product-rules-fixture'), { price: 120000 }),
    ]);
  });
});
after(async () => env?.cleanup());

test('only owners and admins can read orders', async () => {
  const owner = env.authenticatedContext('customer-fixture').firestore();
  const other = env.authenticatedContext('other-fixture').firestore();
  const admin = env.authenticatedContext('admin-fixture').firestore();
  await assertSucceeds(getDoc(doc(owner, 'order/order-rules-fixture')));
  await assertSucceeds(getDoc(doc(admin, 'order/order-rules-fixture')));
  await assertFails(getDoc(doc(other, 'order/order-rules-fixture')));
  await assertFails(getDoc(doc(owner, 'orderDetail/legacy-rules-fixture')));
});

test('client roles, checkout writes and inventory are restricted', async () => {
  const owner = env.authenticatedContext('customer-fixture').firestore();
  const admin = env.authenticatedContext('admin-fixture').firestore();
  await assertSucceeds(updateDoc(doc(owner, 'users/customer-fixture'), { displayName: 'Customer' }));
  await assertFails(updateDoc(doc(owner, 'users/customer-fixture'), { role: 1 }));
  await assertFails(setDoc(doc(owner, 'order/client-created-fixture'), { userID: 'customer-fixture', total: 100 }));
  await assertFails(updateDoc(doc(owner, 'products/product-rules-fixture'), { price: 50000 }));
  await assertSucceeds(updateDoc(doc(admin, 'order/order-rules-fixture'), { status: 1 }));
  await assertFails(updateDoc(doc(admin, 'order/order-rules-fixture'), { status: 1, total: 100 }));
});

test('public visitors can list published posts and read their visible comments', async () => {
  const suffix = randomUUID();
  const reader = env.unauthenticatedContext().firestore();
  const customer = env.authenticatedContext('customer-fixture').firestore();
  const data = {
    name: 'Customer', userID: 'customer-fixture', content: 'A sample comment', date: '1780000000',
    block: true, like: 0, dislike: 0,
  };
  await assertSucceeds(getDocs(query(collection(reader, 'blog'), where('block', '==', true))));
  await assertFails(getDoc(doc(reader, 'blog/draft-fixture')));
  await assertFails(setDoc(doc(customer, 'comments', 'draft-' + suffix), { ...data, blogID: 'draft-fixture' }));
  await assertSucceeds(setDoc(doc(customer, 'comments', 'published-' + suffix), { ...data, blogID: 'published-fixture' }));
  await assertSucceeds(getDocs(query(collection(reader, 'comments'), where('blogID', '==', 'published-fixture'), where('block', '==', true))));
});

test('only admins can upload allowed image types', async () => {
  const owner = env.authenticatedContext('customer-fixture').storage('gs://demo-streetwest.appspot.com');
  const admin = env.authenticatedContext('admin-fixture').storage('gs://demo-streetwest.appspot.com');
  const image = new Uint8Array([137, 80, 78, 71]);
  await assertFails(uploadBytes(ref(owner, 'images/owner-fixture.png'), image, { contentType: 'image/png' }));
  await assertFails(uploadBytes(ref(admin, 'images/admin-fixture.svg'), image, { contentType: 'image/svg+xml' }));
  await assertSucceeds(uploadBytes(ref(admin, 'images/admin-fixture.png'), image, { contentType: 'image/png' }));
});
