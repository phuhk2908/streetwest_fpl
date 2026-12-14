import { TestBed } from '@angular/core/testing';
import { vi } from 'vitest';
import { BlogService } from 'src/app/core/services/blog.service';
import { ProductService } from 'src/app/core/services/product.services';
import { configureComponentTestBed } from 'src/app/testing/component-test-bed';
import { AdminBlogComponent } from './admin-blog.component';

describe('AdminBlogComponent', () => {
  it('sanitizes editor HTML before saving a post', async () => {
    configureComponentTestBed();
    const addBlog = vi.fn();
    TestBed.overrideProvider(BlogService, {
      useValue: { addBlog, getAllBlog: async () => [] },
    });
    TestBed.overrideProvider(ProductService, {
      useValue: { uploadImages: async () => ['/thumbnail.png'] },
    });
    const fixture = TestBed.createComponent(AdminBlogComponent);
    const component = fixture.componentInstance;
    fixture.detectChanges();
    component.formAddBlog.setValue({
      title: 'Sample post',
      date: new Date(2026, 0, 1),
      content: '<p><strong>Sample</strong></p><iframe src="/embedded"></iframe>',
    });

    await component.submitAddBlog([new File(['image'], 'thumbnail.png', { type: 'image/png' })]);

    expect(addBlog).toHaveBeenCalledOnce();
    expect(addBlog).toHaveBeenCalledWith(expect.objectContaining({
      content: '<p><strong>Sample</strong></p>',
      thumbnail: '/thumbnail.png',
    }));
  });
});
