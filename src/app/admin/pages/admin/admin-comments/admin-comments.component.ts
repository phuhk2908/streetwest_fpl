import { CommentI } from 'src/app/interface/comment';
import { Component, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ConfirmationService, MessageService } from 'primeng/api';
import { ConfirmDialog } from 'primeng/confirmdialog';
import { Table } from 'primeng/table';
import { catchError, of } from 'rxjs';
import { BlogService } from 'src/app/core/services/blog.service';
import { AdminHeaderComponent } from '../../../../components/admin-header/admin-header.component';
import { AdminSidebarComponent } from '../../../../components/admin-sidebar/admin-sidebar.component';

@Component({
  selector: 'app-admin-comments',
  templateUrl: './admin-comments.component.html',
  styleUrl: './admin-comments.component.scss',
  imports: [AdminHeaderComponent, AdminSidebarComponent, Table, ConfirmDialog],
})
export class AdminCommentsComponent {
  private readonly service = inject(BlogService);
  private readonly messages = inject(MessageService);
  private readonly confirm = inject(ConfirmationService);
  readonly comments = toSignal(this.service.getCommentsAll().pipe(catchError(() => {
    this.messages.add({ severity: 'error', detail: 'Không thể tải bình luận.' });
    return of<CommentI[]>([]);
  })), { initialValue: [] as CommentI[] });

  async moderate(id: string, block: boolean) {
    try { await this.service.updateComment(id, block); }
    catch { this.messages.add({ severity: 'error', detail: 'Không thể đổi hiển thị bình luận.' }); }
  }

  remove(id: string) {
    this.confirm.confirm({
      message: 'Xóa bình luận này?',
      accept: async () => {
        try { await this.service.deleteComments(id); }
        catch { this.messages.add({ severity: 'error', detail: 'Không thể xóa bình luận.' }); }
      },
    });
  }
}
