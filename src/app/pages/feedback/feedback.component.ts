import { Component } from '@angular/core';
import { BreadcrumbComponent } from '../../components/breadcrumb/breadcrumb.component';
import { NewsletterComponent } from '../../components/newsletter/newsletter.component';

@Component({
  selector: 'app-feedback',
  templateUrl: './feedback.component.html',
  styleUrls: ['./feedback.component.scss'],
  imports: [BreadcrumbComponent, NewsletterComponent],
})
export class FeedbackComponent {
  constructor() {
    window.scrollTo(0, 0);
  }
}
