import { DatePipe } from '@angular/common';
import { Component, OnInit, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { BreadcrumbComponent } from '../../components/breadcrumb/breadcrumb.component';
import { BlogService } from '../../core/services/blog.service';
import { Blog } from '../../interface/blog';

type BlogPage = Awaited<ReturnType<BlogService['getPublishedPage']>>;

@Component({
  selector: 'app-blog',
  imports: [DatePipe, RouterLink, BreadcrumbComponent],
  templateUrl: './blog.component.html',
  styleUrl: './blog.component.scss',
})
export class BlogComponent implements OnInit {
  private readonly service = inject(BlogService);
  private cursor?: BlogPage['next'];
  readonly posts = signal<Blog[]>([]);
  readonly more = signal(true);
  readonly loading = signal(false);
  readonly failed = signal(false);

  ngOnInit() { void this.load(); }

  async load() {
    if (this.loading() || !this.more()) return;
    this.loading.set(true);
    this.failed.set(false);
    try {
      const page = await this.service.getPublishedPage(8, this.cursor);
      this.posts.update(posts => [...posts, ...page.posts]);
      this.cursor = page.next;
      this.more.set(!!this.cursor);
    } catch {
      this.failed.set(true);
    } finally {
      this.loading.set(false);
    }
  }
}
