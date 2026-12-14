import { Component, signal } from '@angular/core';

@Component({
  selector: 'app-home-carousel',
  templateUrl: './home-carousel.component.html',
})
export class HomeCarouselComponent {
  readonly active = signal(0);
  readonly slides = [
    'https://firebasestorage.googleapis.com/v0/b/streetwest-fdf41.appspot.com/o/Banner.png?alt=media&token=a8e9bca8-2b3d-4b3f-8d99-5a13ecf3bdda',
    'https://firebasestorage.googleapis.com/v0/b/streetwest-fdf41.appspot.com/o/Banner2.png?alt=media&token=8e0b0a39-500d-448f-bd19-7db7bf9bd8cf',
  ];

  move(offset: number) {
    this.active.update(index => (index + offset + this.slides.length) % this.slides.length);
  }
}
