import { ComponentFixture, TestBed } from '@angular/core/testing';

import { AccountNotificationsComponent } from './account-notifications.component';

describe('AccountNotificationsComponent', () => {
  let component: AccountNotificationsComponent;
  let fixture: ComponentFixture<AccountNotificationsComponent>;

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [AccountNotificationsComponent],
    });
    fixture = TestBed.createComponent(AccountNotificationsComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
