import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatSnackBar } from '@angular/material/snack-bar';
import { Router } from '@angular/router';
import { RouterLink } from '@angular/router';
import { AuthService } from '../services/auth-service';

@Component({
  selector: 'app-register',
  imports: [
    FormsModule,
    MatFormFieldModule,
    MatInputModule,
    MatButtonModule,
    MatIconModule,
    RouterLink
  ],
  templateUrl: './register.html',
})
export class Register {
  email: string = '';
  password: string = '';
  username: string = '';

  profilePicture: string = 'https://i.pravatar.cc/100';
  profileImage: File | null = null;

  hide = signal(true);

  authService = inject(AuthService);
  snackBar = inject(MatSnackBar);
  router = inject(Router);

  togglePassWord(event: MouseEvent) {
    event.stopPropagation();
    this.hide.set(!this.hide());
  }

  onFileSelected(event: Event) {
    const input = event.target as HTMLInputElement;

    if (!input.files?.length) return;

    const file = input.files[0];
    this.profileImage = file;
    this.profilePicture = URL.createObjectURL(file);
    input.value = '';
  }

  isFormValid(): boolean {
    return (
      !!this.email &&
      !!this.username &&
      !!this.password &&
      this.password.length >= 6 &&
      this.profileImage !== null
    );
  }

  register() {
    if (!this.isFormValid()) {
      this.snackBar.open('Vui lòng nhập đầy đủ thông tin', 'Close', {
        duration: 2000
      });
      return;
    }

    const formData = new FormData();
    formData.append('email', this.email);
    formData.append('password', this.password);
    formData.append('username', this.username);

    if (this.profileImage) {
      formData.append('profileImage', this.profileImage);
    }

    this.authService.register(formData).subscribe({
      next: () => {
        this.snackBar.open('Đăng ký thành công', 'Close', {
          duration: 2000
        });

        this.router.navigate(['/login']);
      },
      error: (error: any) => {
        console.error(error);
        const err = error?.error;

        this.snackBar.open(
          err?.message || 'Đăng ký thất bại',
          'Close',
          { duration: 2000 }
        );

      }
    });
  }
}
