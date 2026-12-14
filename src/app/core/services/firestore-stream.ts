import { DocumentData, Query, onSnapshot } from 'firebase/firestore';
import { Observable } from 'rxjs';

export function watchDocuments(source: Query<DocumentData>) {
  return new Observable<(DocumentData & { id: string })[]>(subscriber =>
    onSnapshot(source, snapshot => subscriber.next(snapshot.docs.map(item => ({ ...item.data(), id: item.id }))),
      error => subscriber.error(error)),
  );
}
