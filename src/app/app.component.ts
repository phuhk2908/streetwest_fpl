import { Component, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { Analytics } from '@angular/fire/analytics';
import { NavigationEnd, Router, RouterOutlet } from '@angular/router';
import { Toast } from 'primeng/toast';
import { filter, map } from 'rxjs';
import { HeaderComponent } from './components/header/header.component';
import { FooterComponent } from './components/footer/footer.component';

@Component({
  selector: 'app-root',
  templateUrl: './app.component.html',
  styleUrl: './app.component.scss',
  imports: [HeaderComponent, RouterOutlet, FooterComponent, Toast],
})
export class AppComponent {
  readonly title = 'StreetWest';
  private readonly router = inject(Router);
  readonly showHeader = toSignal(this.router.events.pipe(
    filter(event => event instanceof NavigationEnd),
    map(() => {
      let route = this.router.routerState.snapshot.root;
      while (route.firstChild) {
        if (route.data['hideStorefront']) return false;
        route = route.firstChild;
      }
      return !route.data['hideStorefront'];
    }),
  ), { initialValue: true });

  constructor() {
    inject(Analytics, { optional: true });
  }
}
