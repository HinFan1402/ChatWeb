import {
  Component,
  ElementRef,
  ViewChild,
  effect,
  inject,
  signal
} from '@angular/core';
import { MatIcon } from '@angular/material/icon';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { ChatService } from '../../services/chat-service';
import { VideoChatService } from '../../services/video-chat-service';
import { MatDialog } from '@angular/material/dialog';
import { VideoChat } from '../../video-chat/video-chat';

@Component({
  selector: 'app-chat-window',
  imports: [MatIcon, MatProgressSpinnerModule],
  templateUrl: './chat-window.html'
})
export class ChatWindow {
  @ViewChild('scrollContainer') scroll!: ElementRef;
  message = signal('');
  dialog = inject(MatDialog)
  signalRService = inject(VideoChatService);
  constructor(public chatService: ChatService) {
    effect(() => {
      const user = this.chatService.currentOpenedChat();
      if (user) {
        this.chatService.loadMessages(user.id);
      }
    });
    effect(() => {
      this.chatService.messages();
      setTimeout(() => {
        this.scroll?.nativeElement.scrollTo({
          top: this.scroll.nativeElement.scrollHeight,
          behavior: 'smooth'
        });
      });
    });
  }
  displayDialog(receiverId: string) {
    this.signalRService.remoteUserId = receiverId;

    this.dialog.open(VideoChat, {
      width: "400px",
      height: "600px",
      disableClose: true,
      autoFocus: false
    })

  }
  sendMessage(userId: string) {
    const msg = this.message().trim();
    if (!msg) return;

    this.chatService.sendMessage(userId, msg);
    this.message.set('');

  }

  isCallSummaryMessage(content: string | null): boolean {
    if (!content) {
      return false;
    }

    const normalized = content.trim().toLowerCase();
    return normalized.startsWith('cuoc goi video keo dai');
  }

  getCallSummaryDuration(content: string | null): string {
    if (!content) {
      return '';
    }

    return content.replace(/^cuoc goi video keo dai\s*/i, '').trim();
  }
}
