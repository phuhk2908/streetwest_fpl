import { ChangeDetectionStrategy, Component, OnInit } from '@angular/core';
import {AuthService} from "../../../core/services/auth/auth.service";

@Component({
  standalone: false,
  changeDetection: ChangeDetectionStrategy.Eager,
  selector: 'app-verify-email',
  templateUrl: './verify-email.component.html',
  styleUrls: ['./verify-email.component.scss'],
})
export class VerifyEmailComponent implements OnInit {
  constructor(public authService: AuthService) {
  }
  ngOnInit() {}
}
