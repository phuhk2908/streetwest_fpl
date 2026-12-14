import { DatePipe } from '@angular/common';
import { Component, OnInit, SecurityContext, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { DomSanitizer } from '@angular/platform-browser';
import { Timestamp } from '@angular/fire/firestore';
import { ConfirmationService, MessageService } from 'primeng/api';
import { ConfirmDialog } from 'primeng/confirmdialog';
import { Dialog } from 'primeng/dialog';
import { FileUpload } from 'primeng/fileupload';
import { Table } from 'primeng/table';
import { BlogService } from 'src/app/core/services/blog.service';
import { ProductService } from 'src/app/core/services/product.services';
import { Blog } from 'src/app/interface/blog';
import { SidebarAdminComponent } from '../../../../components/sidebar-admin/sidebar-admin.component';
import { HeaderAdminComponent } from '../../../../components/header-admin/header-admin.component';
import { RichTextEditorComponent } from './rich-text-editor.component';

@Component({
  selector: 'app-admin-blog',
  imports: [DatePipe, ReactiveFormsModule, ConfirmDialog, Dialog, FileUpload, Table, SidebarAdminComponent, HeaderAdminComponent, RichTextEditorComponent],
  templateUrl: './admin-blog.component.html',
  styleUrl: './admin-blog.component.scss',
})
export class AdminBlogComponent implements OnInit {
  private readonly formBuilder = inject(FormBuilder);
  private readonly sanitizer = inject(DomSanitizer);
  private readonly confirm = inject(ConfirmationService);
  private readonly messages = inject(MessageService);
  private readonly products = inject(ProductService);
  private readonly service = inject(BlogService);
  readonly posts = signal<Blog[]>([]);
  readonly editing = signal<Blog | null>(null);
  readonly visible = signal(false);
  readonly busy = signal(false);
  readonly failed = signal(false);
  readonly form = this.formBuilder.nonNullable.group({
    title: ['', [Validators.required, Validators.pattern(/\S/)]],
    date: ['', Validators.required],
    content: ['', Validators.required],
    block: true,
  });

  ngOnInit() { void this.refresh(); }

  async refresh() {
    this.failed.set(false);
    try { this.posts.set(await this.service.getAllBlog()); }
    catch { this.failed.set(true); }
  }

  open(post: Blog | null = null) {
    this.editing.set(post);
    const date = post?.date?.toDate() ?? new Date();
    const localDate = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
    this.form.reset({ title: post?.title ?? '', date: localDate, content: this.sanitize(post?.content ?? ''), block: post?.block ?? true });
    this.visible.set(true);
  }

  async save(images: File[]) {
    if (this.busy() || this.form.invalid) return;
    const editing = this.editing();
    const { title, date, content, block } = this.form.getRawValue();
    const cleanContent = this.sanitize(content);
    const postedAt = new Date(`${date}T00:00:00`);
    if (!cleanContent || Number.isNaN(postedAt.valueOf()) || (!editing && !images.length)) {
      this.messages.add({ severity: 'warn', detail: 'Vui lòng nhập nội dung, ngày đăng và chọn ảnh đại diện.' });
      return;
    }

    this.busy.set(true);
    try {
      await this.products.withUploadedImages(images, async ([thumbnail]) => {
        const post = { title: title.trim(), date: Timestamp.fromDate(postedAt), content: cleanContent, block, thumbnail: thumbnail ?? editing?.thumbnail ?? '' };
        if (editing?.id) await this.service.updateBlog(editing.id, post);
        else await this.service.addBlog(post);
      });
      this.visible.set(false);
      this.messages.add({ severity: 'success', detail: 'Đã lưu bài viết.' });
      await this.refresh();
    } catch {
      this.messages.add({ severity: 'error', detail: 'Không thể lưu bài viết. Bản nháp vẫn được giữ.' });
    } finally {
      this.busy.set(false);
    }
  }

  remove(id: string) {
    this.confirm.confirm({
      message: 'Xóa bài viết này?',
      accept: async () => {
        try { await this.service.deleteBlog(id); await this.refresh(); }
        catch { this.messages.add({ severity: 'error', detail: 'Không thể xóa bài viết.' }); }
      },
    });
  }

  private sanitize(html: string) { return this.sanitizer.sanitize(SecurityContext.HTML, html) ?? ''; }
}
