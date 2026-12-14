import { AfterViewInit, Component, ElementRef, OnDestroy, SecurityContext, forwardRef, inject, signal, viewChild } from '@angular/core';
import { ControlValueAccessor, NG_VALUE_ACCESSOR } from '@angular/forms';
import { DomSanitizer } from '@angular/platform-browser';
import { Editor } from '@tiptap/core';
import StarterKit from '@tiptap/starter-kit';
import Image from '@tiptap/extension-image';

@Component({
  selector: 'app-rich-text-editor',
  providers: [{ provide: NG_VALUE_ACCESSOR, useExisting: forwardRef(() => RichTextEditorComponent), multi: true }],
  template: `
    <fieldset [disabled]="disabled()" class="border rounded">
      <legend class="visually-hidden">Nội dung bài viết</legend>
      <div class="d-flex flex-wrap gap-1 p-2 border-bottom" aria-label="Định dạng văn bản">
        <button type="button" class="btn btn-outline-secondary btn-sm" (click)="editor?.chain()?.focus()?.toggleBold()?.run()">Đậm</button>
        <button type="button" class="btn btn-outline-secondary btn-sm" (click)="editor?.chain()?.focus()?.toggleItalic()?.run()">Nghiêng</button>
        <button type="button" class="btn btn-outline-secondary btn-sm" (click)="editor?.chain()?.focus()?.toggleUnderline()?.run()">Gạch chân</button>
        <button type="button" class="btn btn-outline-secondary btn-sm" (click)="editor?.chain()?.focus()?.toggleHeading({ level: 2 })?.run()">Tiêu đề</button>
        <button type="button" class="btn btn-outline-secondary btn-sm" (click)="editor?.chain()?.focus()?.toggleBulletList()?.run()">Danh sách</button>
        <button type="button" class="btn btn-outline-secondary btn-sm" (click)="editor?.chain()?.focus()?.toggleOrderedList()?.run()">Đánh số</button>
        <button type="button" class="btn btn-outline-secondary btn-sm" (click)="editor?.chain()?.focus()?.toggleBlockquote()?.run()">Trích dẫn</button>
        <input #url class="form-control form-control-sm w-auto" type="url" placeholder="https://…" aria-label="Địa chỉ liên kết hoặc hình ảnh" />
        <button type="button" class="btn btn-outline-secondary btn-sm" (click)="insertUrl(url.value, false)">Liên kết</button>
        <button type="button" class="btn btn-outline-secondary btn-sm" (click)="insertUrl(url.value, true)">Chèn ảnh</button>
      </div>
      @if (linkError()) { <p class="text-danger px-2">{{ linkError() }}</p> }
      <div #host class="p-2" style="min-height: 14rem"></div>
    </fieldset>
  `,
})
export class RichTextEditorComponent implements AfterViewInit, OnDestroy, ControlValueAccessor {
  private readonly host = viewChild.required<ElementRef<HTMLElement>>('host');
  private readonly sanitizer = inject(DomSanitizer);
  readonly disabled = signal(false);
  readonly linkError = signal('');
  editor?: Editor;
  private value = '';
  private onChange: (html: string) => void = () => {};
  private onTouched = () => {};

  ngAfterViewInit() {
    this.editor = new Editor({
      element: this.host().nativeElement,
      extensions: [StarterKit.configure({ link: { openOnClick: false } }), Image],
      content: this.value,
      editable: !this.disabled(),
      editorProps: { attributes: { 'aria-label': 'Nội dung bài viết', role: 'textbox', 'aria-multiline': 'true' } },
      onBlur: () => this.onTouched(),
      onUpdate: ({ editor }) => {
        this.value = editor.isEmpty ? '' : this.sanitize(editor.getHTML());
        this.onChange(this.value);
      },
    });
  }

  writeValue(html: string | null) {
    this.value = this.sanitize(html ?? '');
    this.editor?.commands.setContent(this.value, { emitUpdate: false });
  }

  registerOnChange(callback: (html: string) => void) { this.onChange = callback; }
  registerOnTouched(callback: () => void) { this.onTouched = callback; }

  setDisabledState(disabled: boolean) {
    this.disabled.set(disabled);
    this.editor?.setEditable(!disabled, false);
  }

  insertUrl(input: string, image: boolean) {
    let url: URL;
    try {
      url = new URL(input.trim());
      if (!['https:', 'http:'].includes(url.protocol)) throw new Error();
    } catch {
      this.linkError.set('Nhập một địa chỉ HTTP hoặc HTTPS hợp lệ.');
      return;
    }
    this.linkError.set('');
    if (image) this.editor?.chain().focus().setImage({ src: url.href }).run();
    else if (this.editor?.state.selection.empty) this.linkError.set('Chọn văn bản trước khi thêm liên kết.');
    else this.editor?.chain().focus().extendMarkRange('link').setLink({ href: url.href }).run();
  }

  ngOnDestroy() { this.editor?.destroy(); }

  private sanitize(html: string) { return this.sanitizer.sanitize(SecurityContext.HTML, html) ?? ''; }
}
