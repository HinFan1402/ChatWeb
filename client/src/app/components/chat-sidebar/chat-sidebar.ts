import { Component, inject, OnInit } from '@angular/core';
import { MatIconModule } from '@angular/material/icon';
import { MatMenuModule } from '@angular/material/menu';
import { AuthService } from '../../services/auth-service';
import { Router } from '@angular/router';
import { TitleCasePipe } from '@angular/common';
import { ChatService } from '../../services/chat-service';
import { User } from '../../models/user';
@Component({
  selector: 'app-chat-sidebar',
  imports: [MatIconModule, MatMenuModule, TitleCasePipe],
  templateUrl: './chat-sidebar.html',
})
export class ChatSidebar implements OnInit {
  authService = inject(AuthService);
  router = inject(Router);
  chatService = inject(ChatService);
  get currentUser() {
    return this.authService.currentLoggedUser;
  }

  logout() {
    this.authService.clearSession();
    this.router.navigate(['/login']);
    this.chatService.disConnectConnection();
  }
  ngOnInit(): void {
    this.chatService.startConnection(this.authService.getAccessToken);
  }
  openChatWindow(user: User) {
    this.chatService.currentOpenedChat.set(user);
    this.chatService.dismissNotification(user.id);
  }
}
