import { ChangeDetectionStrategy, Component, OnInit, SecurityContext } from '@angular/core';
import { DomSanitizer } from '@angular/platform-browser';
import { FormBuilder, FormGroup, Validators } from '@angular/forms';
import { take } from 'rxjs';
import { ConfirmationService, MessageService } from 'primeng/api';
import { DialogService } from 'primeng/dynamicdialog';
import { ProductService } from 'src/app/core/services/product.services';
import { Blog } from 'src/app/interface/blog';
import { Timestamp } from '@angular/fire/firestore';
import { BlogService } from 'src/app/core/services/blog.service';
@Component({
  standalone: false,
  changeDetection: ChangeDetectionStrategy.Eager,
  selector: 'app-admin-blog',
  templateUrl: './admin-blog.component.html',
  styleUrls: ['./admin-blog.component.scss'],
  providers: [DialogService, MessageService]
})
export class AdminBlogComponent implements OnInit {
  formAddBlog!: FormGroup;
  formEditBlog!: FormGroup;
  blog: Blog[] = [];
  sidebarVisibleAdd: boolean = false;
  sidebarVisibleEdit: boolean = false;
  content: string = '';
  date!: Timestamp;
  title: string = '';
  isLoading: boolean = false;
  isShow: boolean = false;
  constructor(
    private _fb: FormBuilder,
    private sanitizer: DomSanitizer,
    private confirmationService: ConfirmationService,
    public messageService: MessageService,
    private pd: ProductService,
    private blogService: BlogService
  ) { }

  ngOnInit(): void {
    this.formAddBlog = this._fb.group({
      title: ['', Validators.required],
      date: ['', [Validators.required]],
      content: ['', Validators.required],
    });
    this.formEditBlog = this._fb.group({
      id: [''],
      title: ['', Validators.required],
      date: ['', [Validators.required]],
      content: ['', Validators.required],
      block: ['', Validators.required],
      thumbnail: ['', Validators.required],
    });
    this.fetchData();
  }
  async fetchData() {
    this.blog = await this.blogService.getAllBlog();
  }
  get f() { return this.formAddBlog.controls; }
  get fedit() { return this.formEditBlog.controls; }

  async submitAddBlog(files: File[]) {
    if (this.isLoading || this.formAddBlog.invalid) {
      return;
    }
    if (files.length === 0) {
      this.messageService.add({ severity: 'warn', summary: 'Warn', detail: 'Bạn chưa chọn ảnh !' });
      return;
    }

    this.isLoading = true;
    try {
      const { title, date, content } = this.formAddBlog.value;
      const [thumbnail] = await this.pd.uploadImages(files);
      await this.blogService.addBlog({
        title,
        date,
        thumbnail,
        content: this.sanitizeContent(content),
        block: true,
      });
      this.messageService.add({ severity: 'success', summary: 'Success', detail: 'Thêm blog thành công' });
      this.sidebarVisibleAdd = false;
      this.formAddBlog.reset();
      await this.fetchData();
    } catch {
      this.messageService.add({ severity: 'error', summary: 'Error', detail: 'Xảy ra lỗi' });
    } finally {
      this.isLoading = false;
    }
  }

  confirmDel(id: string) {
    this.confirmationService.confirm({
      message: 'Bạn có muốn xóa blog không ?',
      icon: 'pi pi-exclamation-triangle',
      accept: () => {
        this.blogService.deleteBlog(id).then(() => {
          this.messageService.add({ severity: 'success', summary: 'Confirmed', detail: 'You have accepted' });
          this.fetchData();
        })
      }
    });
  }
  modalEdit(id: string) {
    this.sidebarVisibleEdit = true;
    this.blogService.getId(id).pipe(take(1)).subscribe(res => {
      this.formEditBlog.patchValue({
        id: id,
        title: res.title,
        date: res.date instanceof Timestamp ? res.date.toDate() : res.date,
        content: this.sanitizeContent(res.content),
        block: res.block,
        thumbnail: res.thumbnail
      });
    });
  }
  async submitEditBlog(files: File[]) {
    if (this.isLoading || this.formEditBlog.invalid) {
      return;
    }

    this.isLoading = true;
    try {
      const { title, date, content, block, thumbnail, id } = this.formEditBlog.value;
      const [newThumbnail = thumbnail] = await this.pd.uploadImages(files);
      await this.blogService.updateBlog({
        title,
        date,
        content: this.sanitizeContent(content),
        block,
        thumbnail: newThumbnail,
        id,
      });
      this.messageService.add({ severity: 'success', summary: 'Success', detail: 'Sửa blog thành công' });
      this.sidebarVisibleEdit = false;
      this.formEditBlog.reset();
      await this.fetchData();
    } catch {
      this.messageService.add({ severity: 'error', summary: 'Error', detail: 'Xảy ra lỗi' });
    } finally {
      this.isLoading = false;
    }
  }

  private sanitizeContent(content: string): string {
    return this.sanitizer.sanitize(SecurityContext.HTML, content) ?? '';
  }
}
