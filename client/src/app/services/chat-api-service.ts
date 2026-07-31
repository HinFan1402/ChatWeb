import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Message } from '../models/message';
import { ApiResponse } from '../models/api-response';
import { AuthService } from './auth-service';

@Injectable({
    providedIn: 'root'
})
export class ChatApiService {
    private http = inject(HttpClient);
    private authService = inject(AuthService);
    private apiUrl = 'http://localhost:5072/chatweb/message';

    getChatHistory(recipientId: string) {
        return this.http.get<ApiResponse<Message[]>>(`${this.apiUrl}/history/${recipientId}`, {
            headers: {
                Authorization: `Bearer ${this.authService.getAccessToken}`
            }
        });
    }
}
