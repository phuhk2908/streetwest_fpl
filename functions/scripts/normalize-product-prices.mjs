import { applicationDefault, initializeApp } from 'firebase-admin/app';
import { FieldPath, getFirestore } from 'firebase-admin/firestore';
import { parseArgs } from 'node:util';

const { values } = parseArgs({
  options: { project: { type: 'string' }, apply: { type: 'boolean', default: false } },
});
if (!values.project) throw new Error('Pass the Firebase project ID explicitly with --project.');

const db = getFirestore(initializeApp({ credential: applicationDefault(), projectId: values.project }));
const products = db.collection('products');
const size = 200;
let cursor;
let candidates = 0;
let skipped = 0;
let updated = 0;

do {
  const query = products.orderBy(FieldPath.documentId()).limit(size);
  const page = await (cursor ? query.startAfter(cursor) : query).get();
  for (const product of page.docs) {
    const before = product.data().price;
    if (typeof before === 'number' && Number.isSafeInteger(before) && before >= 0) continue;
    const price = typeof before === 'string' && /^\d+$/.test(before.trim()) ? Number(before.trim()) : NaN;
    if (!Number.isSafeInteger(price) || price < 0) {
      skipped++;
      console.log(`Review price manually for product ${product.id}.`);
      continue;
    }
    candidates++;
    if (values.apply) {
      const applied = await db.runTransaction(async transaction => {
        const current = await transaction.get(product.ref);
        if (current.data()?.price !== before) return false;
        transaction.update(product.ref, { price });
        return true;
      });
      if (applied) updated++;
    }
  }
  cursor = page.size === size ? page.docs.at(-1) : undefined;
} while (cursor);

console.log(`Convertible prices: ${candidates}. Updated: ${updated}. Require manual review: ${skipped}.`);
