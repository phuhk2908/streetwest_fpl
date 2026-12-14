import { Component } from '@angular/core';
import { BreadcrumbComponent } from '../../components/breadcrumb/breadcrumb.component';
import { FirstBannerComponent } from '../home/first-banner/first-banner.component';

@Component({
  selector: 'app-about-us',
  templateUrl: './about-us.component.html',
  styleUrls: ['./about-us.component.scss'],
  imports: [BreadcrumbComponent, FirstBannerComponent],
})
export class AboutUsComponent {
  constructor() {
    window.scrollTo(0, 0);
  }
}
