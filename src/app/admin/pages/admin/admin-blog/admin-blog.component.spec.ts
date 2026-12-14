import { TestBed } from '@angular/core/testing';
import { vi } from 'vitest';
import { BlogService } from 'src/app/core/services/blog.service';
import { ProductService } from 'src/app/core/services/product.services';
import { configureComponentTestBed } from 'src/app/testing/component-test-bed';
import { AdminBlogComponent } from './admin-blog.component';

describe('AdminBlogComponent', () => {
  it('preserves supported formatting and sanitizes stored blog HTML', async () => {
    configureComponentTestBed();
    const addBlog = vi.fn();
    TestBed.overrideProvider(BlogService, { useValue: { addBlog, getAllBlog: async () => [] } });
    TestBed.overrideProvider(ProductService, {
      useValue: { withUploadedImages: async (_: File[], save: (urls: string[]) => Promise<void>) => save(['/thumbnail.png']) },
    });
    const component = TestBed.createComponent(AdminBlogComponent).componentInstance;
    component.form.setValue({
      title: 'Sample post', date: '2026-01-01', block: true,
      content: '<p><strong>Sample</strong></p><iframe src="/embedded"></iframe>',
    });
    await component.save([new File(['image'], 'thumbnail.png', { type: 'image/png' })]);
    expect(addBlog).toHaveBeenCalledWith(expect.objectContaining({
      content: '<p><strong>Sample</strong></p>', thumbnail: '/thumbnail.png',
    }));
  });
});
