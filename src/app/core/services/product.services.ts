import { Injectable } from '@angular/core';
import {
  DocumentData, OrderByDirection, QueryConstraint, QueryDocumentSnapshot,
  collection, deleteDoc, doc, getDoc, getDocs, limit, orderBy, query,
  runTransaction, setDoc, startAfter, where,
} from 'firebase/firestore';
import { Firestore } from '@angular/fire/firestore';
import { Storage } from '@angular/fire/storage';
import { deleteObject, getDownloadURL, ref, uploadBytes } from 'firebase/storage';
import { Observable, map } from 'rxjs';
import { watchDocuments } from './firestore-stream';
import { Category, Product } from 'src/app/interface/product';

export interface ProductFilter {
  category: string;
  bounds: [number, number] | null;
  sort: OrderByDirection;
}

type Cursor = QueryDocumentSnapshot<DocumentData>;
const photoTypes = new Set(['image/jpeg', 'image/png', 'image/webp', 'image/gif', 'image/avif']);

function readProduct(data: DocumentData): Product {
  return { ...data, price: Number(data['price']), img: data['img'] ?? [], size: data['size'] ?? {} } as Product;
}

@Injectable({ providedIn: 'root' })
export class ProductService {
  constructor(private firestore: Firestore, private storage: Storage) {}

  getAllCategory() {
    return watchDocuments(collection(this.firestore, 'category')) as Observable<Category[]>;
  }

  getProduct() {
    return watchDocuments(collection(this.firestore, 'products')).pipe(map(docs => docs.map(readProduct)));
  }

  async getProductByID(id: string) {
    const snapshot = await getDoc(doc(this.firestore, 'products', id));
    const data = snapshot.data();
    return data ? readProduct({ ...data, id: snapshot.id }) : null;
  }

  async getProductBySlug(slug: string) {
    if (!slug || slug.includes('/')) return null;
    const result = await getDocs(query(collection(this.firestore, 'products'), where('slug', '==', slug), limit(1)));
    const snapshot = result.docs[0];
    if (snapshot) return readProduct({ ...snapshot.data(), id: snapshot.id });
    return /^[A-Za-z0-9_-]{1,128}$/.test(slug) ? this.getProductByID(slug) : null;
  }

  async getHomeProducts() {
    const products = collection(this.firestore, 'products');
    const [newest, featured] = await Promise.all([
      getDocs(query(products, orderBy('date', 'desc'), limit(8))),
      getDocs(query(products, where('feature', 'in', ['1', 1, true]), limit(8))),
    ]);
    const read = (snapshot: typeof newest) => snapshot.docs.map(item => readProduct({ ...item.data(), id: item.id }));
    return { newest: read(newest), featured: read(featured) };
  }

  async getPage(filter: ProductFilter, pageSize: number, cursor?: Cursor) {
    const conditions: QueryConstraint[] = [];
    if (filter.category) conditions.push(where('idCategory', '==', filter.category));
    if (filter.bounds) conditions.push(where('price', '>=', filter.bounds[0]), where('price', '<=', filter.bounds[1]));
    conditions.push(orderBy('price', filter.sort));
    if (cursor) conditions.push(startAfter(cursor));
    const snapshot = await getDocs(query(collection(this.firestore, 'products'), ...conditions, limit(pageSize + 1)));
    const page = snapshot.docs.slice(0, pageSize);
    return {
      products: page.map(item => readProduct({ ...item.data(), id: item.id })),
      next: snapshot.docs.length > pageSize ? page.at(-1) : undefined,
    };
  }

  // Firestore does not support substring search. Reuse a single snapshot while a search is open.
  async getSearchCatalog() {
    const snapshot = await getDocs(collection(this.firestore, 'products'));
    return snapshot.docs.map(item => readProduct({ ...item.data(), id: item.id }));
  }

  async addProduct(data: Omit<Product, 'id' | 'slug'>) {
    const product = doc(collection(this.firestore, 'products'));
    const base = data.name.normalize('NFD').replace(/\p{Mark}/gu, '').toLowerCase().replace(/đ/g, 'd')
      .replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'san-pham';
    await setDoc(product, { ...data, slug: `${base}-${product.id}` });
  }

  async updateProductByID({ id, ...data }: Product, previousSizes: Product['size']) {
    const reference = doc(this.firestore, 'products', id);
    await runTransaction(this.firestore, async transaction => {
      const snapshot = await transaction.get(reference);
      const current = snapshot.data()?.['size'] as Product['size'] | undefined;
      if (!current || Object.keys(current).length !== Object.keys(previousSizes).length ||
          Object.keys(current).some(size =>
            Number(current[size].amount) !== Number(previousSizes[size]?.amount) ||
            Number(current[size].sold ?? 0) !== Number(previousSizes[size]?.sold ?? 0))) {
        throw new Error('Inventory changed. Reopen the product before saving.');
      }
      transaction.update(reference, data);
    });
  }

  deleteProduct(id: string) {
    return deleteDoc(doc(this.firestore, 'products', id));
  }

  async withUploadedImages<T>(images: File[], save: (urls: string[]) => Promise<T>): Promise<T> {
    if (images.some(file => !photoTypes.has(file.type) || file.size > 1000000)) {
      throw new Error('Unsupported image format or size');
    }
    const uploaded: ReturnType<typeof ref>[] = [];
    const results = await Promise.allSettled(images.map(async image => {
      const target = ref(this.storage, `images/${crypto.randomUUID()}`);
      await uploadBytes(target, image, { contentType: image.type });
      uploaded.push(target);
      return getDownloadURL(target);
    }));
    try {
      const urls = results.map(result => {
        if (result.status === 'rejected') throw result.reason;
        return result.value;
      });
      return await save(urls);
    } catch (error) {
      await Promise.allSettled(uploaded.map(target => deleteObject(target)));
      throw error;
    }
  }
}
