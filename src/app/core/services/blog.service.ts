import { Injectable } from '@angular/core';
import {
  DocumentData, QueryDocumentSnapshot, Timestamp, addDoc, collection, deleteDoc, doc,
  getDoc, getDocs, limit, orderBy, query, startAfter, updateDoc, where,
} from 'firebase/firestore';
import { Firestore } from '@angular/fire/firestore';
import { watchDocuments } from './firestore-stream';
import { Observable } from 'rxjs';
import { Blog } from 'src/app/interface/blog';
import { CommentI } from 'src/app/interface/comment';

type Cursor = QueryDocumentSnapshot<DocumentData>;

function readBlog(id: string, data: DocumentData): Blog {
  const stored = data['date'];
  let date: Timestamp | null = null;
  if (stored instanceof Timestamp) date = stored;
  else if (stored instanceof Date && Number.isFinite(stored.getTime())) date = Timestamp.fromDate(stored);
  else if (stored && Number.isInteger(stored.seconds) && stored.seconds >= -62135596800 && stored.seconds < 253402300800) {
    date = new Timestamp(stored.seconds, 0);
  }
  return { ...data, id, date } as Blog;
}

@Injectable({ providedIn: 'root' })
export class BlogService {
  constructor(private firestore: Firestore) {}

  async getPublishedPage(pageSize: number, cursor?: Cursor) {
    const posts = collection(this.firestore, 'blog');
    const snapshot = await getDocs(query(posts, where('block', '==', true), orderBy('date', 'desc'),
      ...(cursor ? [startAfter(cursor)] : []), limit(pageSize + 1)));
    const page = snapshot.docs.slice(0, pageSize);
    return {
      posts: page.map(item => readBlog(item.id, item.data())),
      next: snapshot.docs.length > pageSize ? page.at(-1) : undefined,
    };
  }

  async getAllBlog() {
    const snapshot = await getDocs(query(collection(this.firestore, 'blog'), orderBy('date', 'desc')));
    return snapshot.docs.map(item => readBlog(item.id, item.data()));
  }

  async getBlog(id: string, admin = false) {
    try {
      const snapshot = await getDoc(doc(this.firestore, 'blog', id));
      const data = snapshot.data();
      return data && (admin || data['block'] === true) ? readBlog(snapshot.id, data) : null;
    } catch (error) {
      if (!admin && (error as { code?: string }).code === 'permission-denied') return null;
      throw error;
    }
  }

  addBlog(data: Blog) { return addDoc(collection(this.firestore, 'blog'), data); }
  deleteBlog(id: string) { return deleteDoc(doc(this.firestore, 'blog', id)); }
  updateBlog(id: string, data: Omit<Blog, 'id'>) { return updateDoc(doc(this.firestore, 'blog', id), { ...data }); }

  postComment(data: CommentI) { return addDoc(collection(this.firestore, 'comments'), data); }
  getCommentsAll() {
    return watchDocuments(query(collection(this.firestore, 'comments'), orderBy('date', 'desc'))) as Observable<CommentI[]>;
  }
  updateComment(id: string, block: boolean) { return updateDoc(doc(this.firestore, 'comments', id), { block }); }
  deleteComments(id: string) { return deleteDoc(doc(this.firestore, 'comments', id)); }

  async getComments(blogId: string, pageSize: number, cursor?: Cursor) {
    const snapshot = await getDocs(query(collection(this.firestore, 'comments'),
      where('blogID', '==', blogId), where('block', '==', true), orderBy('date', 'desc'),
      ...(cursor ? [startAfter(cursor)] : []), limit(pageSize + 1)));
    const page = snapshot.docs.slice(0, pageSize);
    return {
      comments: page.map(item => ({ ...item.data(), id: item.id } as CommentI)),
      next: snapshot.docs.length > pageSize ? page.at(-1) : undefined,
    };
  }
}
