import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatSnackBar } from '@angular/material/snack-bar';
import { Router, RouterLink } from '@angular/router';

import { AuthService } from '../services/auth-service';
import { HttpErrorResponse } from '@angular/common/http';
import { ApiResponse } from '../models/api-response';
import { switchMap } from 'rxjs';

@Component({
  selector: 'app-login',
  imports: [
    FormsModule,
    MatFormFieldModule,
    MatInputModule,
    MatButtonModule,
    MatIconModule,
    RouterLink,
  ],
  templateUrl: './login.html',
})
export class Login {
  email: string = '';
  password: string = '';

  hide = signal(true);

  authService = inject(AuthService);
  snackBar = inject(MatSnackBar);
  router = inject(Router);

  togglePassWord(event: MouseEvent) {
    event.stopPropagation();
    this.hide.set(!this.hide());
  }

  login() {
    this.authService
      .login(this.email, this.password)
      .pipe(switchMap(() => this.authService.me()))
      .subscribe({
        next: () => {
          this.snackBar.open('Đăng nhập thành công', 'Đóng');
          this.router.navigate(['/chat']);
        },
        error: (err: HttpErrorResponse) => {
          const error = err.error as ApiResponse<string>;
          this.snackBar.open(error.error, 'Close', {
            duration: 3000,
          });
        },
      });
  }
}
