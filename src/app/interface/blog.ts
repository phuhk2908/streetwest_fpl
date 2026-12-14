import { Timestamp } from '@angular/fire/firestore';

export interface Blog {
  id?: string;
  date: Timestamp | null;
  thumbnail: string;
  title: string;
  content: string;
  block?: boolean;
}
