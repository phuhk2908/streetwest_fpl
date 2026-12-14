import { ChangeDetectionStrategy, Component } from '@angular/core';

@Component({
  standalone: false,
  changeDetection: ChangeDetectionStrategy.Eager,
  selector: 'app-account-nofication',
  templateUrl: './account-nofication.component.html',
  styleUrls: ['./account-nofication.component.scss']
})
export class AccountNoficationComponent {

}
