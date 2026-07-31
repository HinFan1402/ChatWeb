import { Component, inject } from '@angular/core';
import { ChatSidebar } from '../components/chat-sidebar/chat-sidebar';
import { ChatWindow } from '../components/chat-window/chat-window';
import { ChatRightSidebar } from "../components/chat-right-sidebar/chat-right-sidebar";
import { ChatService } from '../services/chat-service';
@Component({
  selector: 'app-chat',
  imports: [ChatSidebar, ChatWindow, ChatRightSidebar],
  templateUrl: './chat.html',
  styleUrl: './chat.scss',
})
export class Chat {
  chatService = inject(ChatService);

  openNotificationChat(senderId: string) {
    this.chatService.openChatFromNotification(senderId);
  }
}
