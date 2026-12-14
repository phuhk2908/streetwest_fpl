import { DatePipe } from '@angular/common';
import { Component, DestroyRef, OnInit, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { catchError, from, map, of, switchMap, tap } from 'rxjs';
import { NewsletterComponent } from '../../../components/newsletter/newsletter.component';
import { AuthService } from '../../../core/services/auth/auth.service';
import { BlogService } from '../../../core/services/blog.service';
import { Blog } from '../../../interface/blog';
import { CommentI } from '../../../interface/comment';

type CommentPage = Awaited<ReturnType<BlogService['getComments']>>;

@Component({
  selector: 'app-blogdetails',
  imports: [DatePipe, ReactiveFormsModule, RouterLink, NewsletterComponent],
  templateUrl: './blogdetails.component.html',
  styleUrl: './blogdetails.component.scss',
})
export class BlogdetailsComponent implements OnInit {
  private readonly service = inject(BlogService);
  private readonly route = inject(ActivatedRoute);
  private readonly destroyRef = inject(DestroyRef);
  readonly auth = inject(AuthService);
  readonly post = signal<Blog | null>(null);
  readonly comments = signal<CommentI[]>([]);
  readonly loading = signal(true);
  readonly failed = signal(false);
  readonly loadingComments = signal(false);
  readonly more = signal(false);
  readonly commentError = signal('');
  readonly posting = signal(false);
  readonly form = inject(FormBuilder).nonNullable.group({
    name: ['', Validators.maxLength(120)],
    content: ['', [Validators.required, Validators.maxLength(2000), Validators.pattern(/\S/)]],
  });
  private cursor?: CommentPage['next'];
  private commentRequest = 0;

  ngOnInit() {
    this.route.paramMap.pipe(
      map(params => params.get('id') ?? ''),
      tap(() => {
        this.loading.set(true);
        this.failed.set(false);
        this.post.set(null);
        this.resetComments();
        this.form.reset();
      }),
      switchMap(id => from(this.service.getBlog(id)).pipe(catchError(() => {
        this.failed.set(true);
        return of(null);
      }))),
      takeUntilDestroyed(this.destroyRef),
    ).subscribe(post => {
      this.post.set(post);
      this.loading.set(false);
      if (post) void this.loadComments();
    });
  }

  private resetComments() {
    ++this.commentRequest;
    this.cursor = undefined;
    this.comments.set([]);
    this.more.set(false);
    this.loadingComments.set(false);
    this.commentError.set('');
  }

  async loadComments() {
    const id = this.post()?.id;
    if (!id || this.loadingComments()) return;
    const request = ++this.commentRequest;
    this.loadingComments.set(true);
    this.commentError.set('');
    try {
      const page = await this.service.getComments(id, 5, this.cursor);
      if (request !== this.commentRequest) return;
      this.comments.update(items => [...items, ...page.comments]);
      this.cursor = page.next;
      this.more.set(!!this.cursor);
    } catch {
      if (request === this.commentRequest) this.commentError.set('Không thể tải bình luận.');
    } finally {
      if (request === this.commentRequest) this.loadingComments.set(false);
    }
  }

  async postComment() {
    const id = this.post()?.id;
    if (!id || this.form.invalid || this.posting()) return;
    this.posting.set(true);
    try {
      const user = await this.auth.getCurrentUser();
      if (!user || this.post()?.id !== id) return;
      const value = this.form.getRawValue();
      await this.service.postComment({
        name: (value.name.trim() || user.displayName || 'Khách hàng').slice(0, 120),
        content: value.content.trim(), userID: user.uid, blogID: id,
        date: String(Math.floor(Date.now() / 1000)), like: 0, dislike: 0, block: true,
      });
      if (this.post()?.id !== id) return;
      this.form.reset();
      this.resetComments();
      await this.loadComments();
    } catch {
      if (this.post()?.id === id) this.commentError.set('Không thể đăng bình luận.');
    } finally {
      this.posting.set(false);
    }
  }
}
