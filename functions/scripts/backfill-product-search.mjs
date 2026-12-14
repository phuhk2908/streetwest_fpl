import { applicationDefault, initializeApp } from 'firebase-admin/app';
import { FieldPath, getFirestore } from 'firebase-admin/firestore';
import { parseArgs } from 'node:util';
import { buildSearchGrams } from '../catalog-search.mjs';

const { values } = parseArgs({
  options: { project: { type: 'string' }, apply: { type: 'boolean', default: false } },
});
if (!values.project) throw new Error('Pass the Firebase project ID explicitly with --project.');

const db = getFirestore(initializeApp({ credential: applicationDefault(), projectId: values.project }));
const products = db.collection('products');
const ordered = products.orderBy(FieldPath.documentId()).limit(200);
const hasSameGrams = (saved, next) => Array.isArray(saved) &&
  saved.length === next.length && saved.every((gram, index) => gram === next[index]);
let cursor;
let candidates = 0;
let updated = 0;
let skipped = 0;

do {
  const page = await (cursor ? ordered.startAfter(cursor) : ordered).get();
  for (const product of page.docs) {
    const data = product.data();
    if (typeof data.name !== 'string' || !data.name.trim()) {
      skipped++;
      console.log(`Review missing product name for ${product.id}.`);
      continue;
    }
    if (hasSameGrams(data.searchGrams, buildSearchGrams(data.name))) continue;
    candidates++;
    if (values.apply) {
      const applied = await db.runTransaction(async (tx) => {
        const snapshot = await tx.get(product.ref);
        const current = snapshot.data();
        if (!current || typeof current.name !== 'string' || !current.name.trim()) return false;
        const next = buildSearchGrams(current.name);
        if (hasSameGrams(current.searchGrams, next)) return false;
        tx.update(product.ref, { searchGrams: next });
        return true;
      });
      if (applied) updated++;
    }
  }
  cursor = page.size === 200 ? page.docs.at(-1) : undefined;
} while (cursor);

console.log(`Products needing search fragments: ${candidates}. Updated: ${updated}. Require manual review: ${skipped}.`);
