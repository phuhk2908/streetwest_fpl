import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { test } from 'node:test';
import { initializeTestEnvironment } from '@firebase/rules-unit-testing';
import { deleteApp, initializeApp } from 'firebase/app';
import { connectAuthEmulator, getAuth, signInAnonymously } from 'firebase/auth';
import { doc, getDoc, setDoc } from 'firebase/firestore';
import { connectFunctionsEmulator, getFunctions, httpsCallable } from 'firebase/functions';

test('concurrent buyers cannot buy the same last unit and retries return the saved receipt', async () => {
  const projectId = 'demo-streetwest';
  const appConfig = { projectId, apiKey: 'demo-api-key', appId: 'demo-app' };
  const apps = [initializeApp(appConfig, randomUUID()), initializeApp(appConfig, randomUUID())];
  const env = await initializeTestEnvironment({ projectId, firestore: { host: '127.0.0.1', port: 8080 } });
  const productId = `last-unit-${randomUUID()}`;
  try {
    await env.withSecurityRulesDisabled(async context => {
      await setDoc(doc(context.firestore(), 'products', productId), { name: 'Last unit', price: 120000, size: { M: { amount: 1, sold: 0 } } });
    });
    const calls = await Promise.all(apps.map(async app => {
      const auth = getAuth(app);
      connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true });
      await signInAnonymously(auth);
      const functions = getFunctions(app);
      connectFunctionsEmulator(functions, '127.0.0.1', 5001);
      const checkout = httpsCallable(functions, 'checkout');
      const request = {
        requestId: randomUUID(), items: [{ productId, size: 'M', quantity: 1, expectedUnitPrice: 120000 }], expectedTotal: 135000,
        billing: { fullName: 'Customer', phone: '0900000000', address: 'Example Street', city: 'Example City' },
      };
      return () => checkout(request);
    }));
    const results = await Promise.allSettled(calls.map(call => call()));
    assert.equal(results.filter(result => result.status === 'fulfilled').length, 1);
    const winner = results.findIndex(result => result.status === 'fulfilled');
    assert.equal(results[1 - winner].reason.code, 'functions/failed-precondition');
    assert.equal(results[winner].value.data.total, 135000);
    assert.deepEqual((await calls[winner]()).data, results[winner].value.data);
    await env.withSecurityRulesDisabled(async context => {
      const snapshot = await getDoc(doc(context.firestore(), 'products', productId));
      assert.deepEqual(snapshot.data().size.M, { amount: 0, sold: 1 });
    });
  } finally {
    await Promise.all(apps.map(deleteApp));
    await env.cleanup();
  }
});
