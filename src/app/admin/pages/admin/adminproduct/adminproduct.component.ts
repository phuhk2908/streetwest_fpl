import { Component, inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ConfirmationService, MessageService } from 'primeng/api';
import { ConfirmDialog } from 'primeng/confirmdialog';
import { Dialog } from 'primeng/dialog';
import { FileUpload } from 'primeng/fileupload';
import { Table } from 'primeng/table';
import { catchError, of } from 'rxjs';
import { ProductService } from 'src/app/core/services/product.services';
import { Category, Product } from 'src/app/interface/product';
import { HeaderAdminComponent } from '../../../../components/header-admin/header-admin.component';
import { SidebarAdminComponent } from '../../../../components/sidebar-admin/sidebar-admin.component';
import { VndPipe } from '../../../../core/pipe/format.pipe';

const integer = [Validators.required, Validators.min(0), Validators.pattern(/^\d+$/)];
const sizes = ['M', 'L', 'XL'] as const;

@Component({
  selector: 'app-adminproduct',
  templateUrl: './adminproduct.component.html',
  styleUrl: './adminproduct.component.scss',
  imports: [HeaderAdminComponent, SidebarAdminComponent, VndPipe, Table, Dialog, ConfirmDialog, FileUpload, ReactiveFormsModule],
})
export class AdminproductComponent {
  private readonly builder = inject(FormBuilder).nonNullable;
  private readonly service = inject(ProductService);
  private readonly messages = inject(MessageService);
  private readonly confirmation = inject(ConfirmationService);
  readonly visible = signal(false);
  readonly busy = signal(false);
  readonly editing = signal<Product | null>(null);
  readonly sizes = sizes;
  readonly products = toSignal(this.service.getProduct().pipe(catchError(() => {
    this.messages.add({ severity: 'error', detail: 'Không thể tải sản phẩm.' });
    return of<Product[]>([]);
  })), { initialValue: [] as Product[] });
  readonly categories = toSignal(this.service.getAllCategory().pipe(catchError(() => {
    this.messages.add({ severity: 'error', detail: 'Không thể tải danh mục.' });
    return of<Category[]>([]);
  })), { initialValue: [] as Category[] });
  readonly form = this.builder.group({
    name: ['', [Validators.required, Validators.pattern(/\S/)]],
    price: [0, integer],
    date: ['', Validators.required],
    feature: ['0', Validators.required],
    idCategory: ['', Validators.required],
    M: [0, integer], L: [0, integer], XL: [0, integer],
  });

  open(product: Product | null = null) {
    this.editing.set(product);
    this.form.reset({
      name: product?.name ?? '', price: product?.price ?? 0,
      date: product?.date ?? new Date().toISOString().slice(0, 10),
      feature: String(product?.feature ?? '0'), idCategory: product?.idCategory ?? '',
      M: Number(product?.size['M']?.amount ?? 0),
      L: Number(product?.size['L']?.amount ?? 0),
      XL: Number(product?.size['XL']?.amount ?? 0),
    });
    this.visible.set(true);
  }

  async save(files: File[]) {
    if (this.busy() || this.form.invalid) return;
    const previous = this.editing();
    if (!previous && !files.length) {
      this.messages.add({ severity: 'warn', detail: 'Vui lòng chọn ảnh cho sản phẩm.' });
      return;
    }
    const { name, price, date, feature, idCategory, ...available } = this.form.getRawValue();
    const size = { ...previous?.size };
    for (const name of sizes) size[name] = { amount: Number(available[name]), sold: Number(size[name]?.sold ?? 0) };
    this.busy.set(true);
    try {
      await this.service.withUploadedImages(files, async urls => {
        const data = { name: name.trim(), price: Number(price), date, feature, idCategory, img: [...(previous?.img ?? []), ...urls], size };
        if (previous) await this.service.updateProductByID({ id: previous.id, ...data }, previous.size);
        else await this.service.addProduct(data);
      });
      this.visible.set(false);
      this.messages.add({ severity: 'success', detail: 'Đã lưu sản phẩm.' });
    } catch (error) {
      const changed = error instanceof Error && error.message.startsWith('Inventory changed');
      this.messages.add({ severity: 'error', detail: changed
        ? 'Tồn kho đã thay đổi. Vui lòng mở lại sản phẩm trước khi lưu.'
        : 'Không thể lưu sản phẩm. Nội dung đang chỉnh sửa vẫn được giữ.' });
    } finally {
      this.busy.set(false);
    }
  }

  remove(id: string) {
    this.confirmation.confirm({
      message: 'Xóa sản phẩm này?',
      accept: async () => {
        try { await this.service.deleteProduct(id); }
        catch { this.messages.add({ severity: 'error', detail: 'Không thể xóa sản phẩm.' }); }
      },
    });
  }
}
