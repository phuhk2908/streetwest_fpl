import { Injectable, signal } from '@angular/core';
import {
  GoogleAuthProvider, User, createUserWithEmailAndPassword, onAuthStateChanged,
  sendEmailVerification, sendPasswordResetEmail, signInWithEmailAndPassword,
  signInWithPopup, signOut, updateProfile,
} from 'firebase/auth';
import { Auth } from '@angular/fire/auth';
import { Firestore } from '@angular/fire/firestore';
import { doc, getDocFromServer, setDoc } from 'firebase/firestore';
import { Router } from '@angular/router';
import { MessageService } from 'primeng/api';

interface UserProfile {
  uid: string;
  displayName: string | null;
  email: string | null;
  photoURL: string | null;
  emailVerified: boolean;
  role?: number;
}

@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly currentUser = signal<User | null>(null);
  private readonly loading = signal(false);

  constructor(
    private auth: Auth,
    private firestore: Firestore,
    private router: Router,
    private messages: MessageService,
  ) {
    onAuthStateChanged(this.auth, user => this.currentUser.set(user));
  }

  get userData() { return this.currentUser(); }
  get isLoggedIn() { return this.userData !== null; }
  get isLoading() { return this.loading(); }

  async getCurrentUser() {
    await this.auth.authStateReady();
    return this.auth.currentUser;
  }

  async getRole(uid: string) {
    const profile = await getDocFromServer(doc(this.firestore, 'users', uid));
    return profile.data() as UserProfile | undefined;
  }

  async isAdmin() {
    const user = await this.getCurrentUser();
    return !!user && (await this.getRole(user.uid))?.role === 1;
  }

  async signIn(email: string, password: string, admin = false) {
    if (this.loading()) return;
    this.loading.set(true);
    try {
      const { user } = await signInWithEmailAndPassword(this.auth, email.trim(), password);
      await this.ensureProfile(user);
      await this.finishSignIn(admin);
    } catch {
      this.showError('Không thể đăng nhập. Vui lòng kiểm tra thông tin và thử lại.');
    } finally {
      this.loading.set(false);
    }
  }

  async signUp(email: string, password: string, name: string) {
    if (this.loading()) return;
    this.loading.set(true);
    let user: User | undefined;
    try {
      ({ user } = await createUserWithEmailAndPassword(this.auth, email.trim(), password));
      await updateProfile(user, { displayName: name.trim() });
      await this.ensureProfile(user);
      await sendEmailVerification(user);
      await this.router.navigate(['/verify-email-address']);
    } catch {
      if (user) {
        this.showError('Tài khoản đã được tạo. Vui lòng thử gửi lại email xác thực.');
        await this.router.navigate(['/verify-email-address']);
      } else {
        this.showError('Không thể đăng ký. Vui lòng kiểm tra thông tin hoặc đăng nhập nếu đã có tài khoản.');
      }
    } finally {
      this.loading.set(false);
    }
  }

  async GoogleAuth(admin = false) {
    if (this.loading()) return;
    this.loading.set(true);
    try {
      const { user } = await signInWithPopup(this.auth, new GoogleAuthProvider());
      await this.ensureProfile(user);
      await this.finishSignIn(admin);
    } catch {
      this.showError('Không thể đăng nhập bằng Google. Vui lòng thử lại.');
    } finally {
      this.loading.set(false);
    }
  }

  async SendVerificationMail() {
    if (this.loading()) return;
    this.loading.set(true);
    try {
      const user = await this.getCurrentUser();
      if (!user) {
        await this.router.navigate(['/sign-in']);
        return;
      }
      await this.ensureProfile(user);
      await sendEmailVerification(user);
      this.messages.add({ severity: 'success', detail: 'Đã gửi email xác thực.' });
    } catch {
      this.showError('Không thể gửi email xác thực. Vui lòng thử lại.');
    } finally {
      this.loading.set(false);
    }
  }

  async ForgotPassword(email: string) {
    if (!email.trim() || this.loading()) return;
    this.loading.set(true);
    try {
      await sendPasswordResetEmail(this.auth, email.trim());
    } catch (error) {
      if ((error as { code?: string }).code !== 'auth/user-not-found') {
        this.showError('Không thể gửi yêu cầu. Vui lòng thử lại.');
        return;
      }
    } finally {
      this.loading.set(false);
    }
    this.messages.add({ severity: 'info', detail: 'Nếu tài khoản tồn tại, email đặt lại mật khẩu sẽ được gửi.' });
  }

  async SignOut() {
    try {
      await signOut(this.auth);
      await this.router.navigate(['/']);
    } catch {
      this.showError('Không thể đăng xuất. Vui lòng thử lại.');
    }
  }

  private async finishSignIn(admin: boolean) {
    if (admin && !await this.isAdmin()) {
      this.showError('Tài khoản này không có quyền quản trị.');
      await this.router.navigate(['/shop']);
      return;
    }
    await this.router.navigate(admin ? ['/admin'] : ['/']);
  }

  private async ensureProfile(user: User) {
    const existing = await this.getRole(user.uid);
    if (!existing) {
      await setDoc(doc(this.firestore, 'users', user.uid), {
        uid: user.uid, email: user.email, displayName: user.displayName,
        photoURL: user.photoURL, emailVerified: user.emailVerified,
      }, { merge: true });
    }
  }

  private showError(detail: string) {
    this.messages.add({ severity: 'error', detail });
  }
}
