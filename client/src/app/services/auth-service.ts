import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { Observable, catchError, tap, throwError } from 'rxjs';
import { ApiResponse } from '../models/api-response';
import { User } from '../models/user';

@Injectable({
  providedIn: 'root',
})
export class AuthService {
  private baseUrl = 'http://localhost:5072/chatweb';
  private tokenKey = 'token';
  private userKey = 'user';
  httpClient = inject(HttpClient);

  register(data: FormData): Observable<ApiResponse<string>> {
    return this.httpClient.post<ApiResponse<string>>(`${this.baseUrl}/register`, data);
  }

  login(email: string, password: string): Observable<ApiResponse<string>> {
    return this.httpClient
      .post<ApiResponse<string>>(`${this.baseUrl}/login`, { email, password })
      .pipe(
        tap((response) => {
          if (response.isSuccess && response.data) {
            localStorage.setItem(this.tokenKey, response.data);
          }
        })
      );
  }

  me(): Observable<ApiResponse<User>> {
    return this.httpClient
      .get<ApiResponse<User>>(`${this.baseUrl}/me`, {
        headers: {
          Authorization: `Bearer ${this.getAccessToken}`,
        }
      })
      .pipe(
        tap((response) => {
          if (response.isSuccess) {
            localStorage.setItem(this.userKey, JSON.stringify(response.data));
          }
        }),
        catchError((error: HttpErrorResponse) => {
          if (error.status === 401) {
            this.clearSession();
          }
          return throwError(() => error);
        })
      );
  }

  get getAccessToken(): string {
    if (typeof localStorage === 'undefined') {
      return '';
    }

    const token = localStorage.getItem(this.tokenKey) || '';
    if (!token) {
      return '';
    }

    if (this.isTokenExpired(token)) {
      this.clearSession();
      return '';
    }

    return token;
  }

  isLoggedIn(): boolean {
    if (typeof localStorage === 'undefined') {
      return false;
    }

    const token = localStorage.getItem(this.tokenKey);
    if (!token) {
      return false;
    }

    if (this.isTokenExpired(token)) {
      this.clearSession();
      return false;
    }

    return true;
  }

  clearSession(): void {
    if (typeof localStorage === 'undefined') {
      return;
    }
    localStorage.removeItem(this.tokenKey);
    localStorage.removeItem(this.userKey);
  }

  private isTokenExpired(token: string): boolean {
    try {
      const [, payload = ''] = token.split('.');
      if (!payload) {
        return true;
      }

      const normalizedPayload = payload
        .replace(/-/g, '+')
        .replace(/_/g, '/')
        .padEnd(Math.ceil(payload.length / 4) * 4, '=');

      const parsed = JSON.parse(atob(normalizedPayload)) as { exp?: number };
      if (!parsed.exp || !Number.isFinite(parsed.exp)) {
        return true;
      }

      return Date.now() >= parsed.exp * 1000;
    } catch {
      return true;
    }
  }
  get currentLoggedUser(): User | null {
    if (typeof localStorage === 'undefined') {
      return null;
    }

    const rawUser = localStorage.getItem(this.userKey);
    if (!rawUser) {
      return null;
    }

    try {
      return JSON.parse(rawUser) as User;
    } catch {
      return null;
    }
  }
}
