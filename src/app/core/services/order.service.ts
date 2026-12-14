import { Injectable } from '@angular/core';
import { collection, doc, getDocs, orderBy, query, updateDoc, where } from 'firebase/firestore';
import { Firestore } from '@angular/fire/firestore';
import { watchDocuments } from './firestore-stream';
import { Functions } from '@angular/fire/functions';
import { httpsCallable } from 'firebase/functions';
import { Observable } from 'rxjs';
import { Order, OrderDetails } from 'src/app/interface/order';

@Injectable({ providedIn: 'root' })
export class OrderService {
  constructor(private firestore: Firestore, private functions: Functions) {}

  delOrder(id: string) {
    return httpsCallable<{ orderId: string }, { removed: boolean }>(this.functions, 'removeOrder')({ orderId: id });
  }

  getOrders() {
    return watchDocuments(query(collection(this.firestore, 'order'), orderBy('date', 'desc'))) as Observable<Order[]>;
  }

  async getDetails(orderId: string) {
    const { data } = await httpsCallable<{ orderId: string }, OrderDetails>(this.functions, 'getOrderDetails')({ orderId });
    return data;
  }

  async getOrderByIDUser(uid: string) {
    const snapshot = await getDocs(query(collection(this.firestore, 'order'), where('userID', '==', uid), orderBy('date', 'desc')));
    return snapshot.docs.map(doc => ({ ...doc.data(), id: doc.id } as Order));
  }

  updateStatus(id: string, status: number) {
    return updateDoc(doc(this.firestore, 'order', id), { status });
  }
}
