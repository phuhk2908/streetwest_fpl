import { Component, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { catchError, of } from 'rxjs';
import { ProductService } from '../../../core/services/product.services';

@Component({
  selector: 'app-home-category',
  imports: [RouterLink],
  templateUrl: './home-category.component.html',
  styleUrl: './home-category.component.scss',
})
export class HomeCategoryComponent {
  readonly categories = toSignal(inject(ProductService).getAllCategory().pipe(catchError(() => of([]))), { initialValue: [] });
}
