import { inject, Injectable, NgZone, signal } from '@angular/core';
import { AuthService } from './auth-service';
import { User } from '../models/user';
import { HubConnection, HubConnectionBuilder } from '@microsoft/signalr';
import { Message } from '../models/message';
import { ChatApiService } from './chat-api-service';
import { firstValueFrom } from 'rxjs';

interface MessageNotification {
  senderId: string;
  senderName: string;
  previewContent: string;
  count: number;
}

@Injectable({ providedIn: 'root' })
export class ChatService {
  private authService = inject(AuthService);
  private chatApiService = inject(ChatApiService);
  private zone = inject(NgZone);

  onlineUsers = signal<User[]>([]);
  currentOpenedChat = signal<User | null>(null);
  messages = signal<Message[]>([]);
  isLoadingMessages = signal(false);
  messageNotifications = signal<MessageNotification[]>([]);

  private notificationQueue: MessageNotification[] = [];
  private notificationTimers = new Map<string, ReturnType<typeof setTimeout>>();

  private hubUrl = 'http://localhost:5072/hub/chat';
  private hubConnection: HubConnection | null = null;
  private typingTimeout?: ReturnType<typeof setTimeout>;

  private mapMessage(msg: Message): Message {
    const currentUser = this.authService.currentLoggedUser;
    return { ...msg, isMe: msg.senderId === currentUser?.id };
  }

  private getSenderName(senderId: string): string {
    const sender = this.onlineUsers().find(u => u.id === senderId);
    return sender?.fullName || sender?.userName || 'Nguoi dung';
  }

  private getPreview(content: string | null, maxLength = 60): string {
    const trimmed = (content || '').trim();
    if (!trimmed) return '(Tin nhan moi)';
    return trimmed.length > maxLength ? `${trimmed.slice(0, maxLength)}...` : trimmed;
  }

  private scheduleNotificationAutoDismiss(senderId: string) {
    const currentTimer = this.notificationTimers.get(senderId);
    if (currentTimer) {
      clearTimeout(currentTimer);
    }

    const nextTimer = setTimeout(() => {
      this.dismissNotification(senderId);
    }, 4000);

    this.notificationTimers.set(senderId, nextTimer);
  }

  private promoteNotificationFromQueue() {
    if (this.messageNotifications().length >= 3) return;
    const next = this.notificationQueue.shift();
    if (!next) return;

    this.messageNotifications.update(items => [...items, next]);
    this.scheduleNotificationAutoDismiss(next.senderId);
  }

  private queueNotification(msg: Message) {
    const currentUserId = this.authService.currentLoggedUser?.id;
    if (!msg.senderId || msg.senderId === currentUserId) return;

    const senderId = msg.senderId;
    const previewContent = this.getPreview(msg.content);
    const senderName = this.getSenderName(senderId);

    const active = this.messageNotifications();
    const activeIndex = active.findIndex(item => item.senderId === senderId);
    if (activeIndex >= 0) {
      this.messageNotifications.update(items =>
        items.map(item =>
          item.senderId === senderId
            ? {
              ...item,
              senderName,
              previewContent,
              count: item.count + 1,
            }
            : item
        )
      );
      this.scheduleNotificationAutoDismiss(senderId);
      return;
    }

    const queuedIndex = this.notificationQueue.findIndex(item => item.senderId === senderId);
    if (queuedIndex >= 0) {
      this.notificationQueue[queuedIndex] = {
        ...this.notificationQueue[queuedIndex],
        senderName,
        previewContent,
        count: this.notificationQueue[queuedIndex].count + 1,
      };
      return;
    }

    const newItem: MessageNotification = {
      senderId,
      senderName,
      previewContent,
      count: 1,
    };

    if (active.length < 3) {
      this.messageNotifications.update(items => [...items, newItem]);
      this.scheduleNotificationAutoDismiss(senderId);
      return;
    }

    this.notificationQueue.push(newItem);
  }

  dismissNotification(senderId: string) {
    this.messageNotifications.update(items => items.filter(item => item.senderId !== senderId));
    this.notificationQueue = this.notificationQueue.filter(item => item.senderId !== senderId);

    const timer = this.notificationTimers.get(senderId);
    if (timer) {
      clearTimeout(timer);
      this.notificationTimers.delete(senderId);
    }

    this.promoteNotificationFromQueue();
  }

  openChatFromNotification(senderId: string) {
    const targetUser = this.onlineUsers().find(u => u.id === senderId);
    if (targetUser) {
      this.currentOpenedChat.set(targetUser);
    }

    this.onlineUsers.update(users =>
      users.map(u =>
        u.id === senderId ? { ...u, unreadCount: 0 } : u
      )
    );

    this.dismissNotification(senderId);
  }

  startConnection(token: string) {
    this.hubConnection = new HubConnectionBuilder()
      .withUrl(this.hubUrl, {
        accessTokenFactory: () => token,
      })
      .withAutomaticReconnect()
      .build();

    this.hubConnection.start()
      .catch(err => console.error('Connection error:', err));

    this.hubConnection.on('OnlineUsers', (users: User[]) => {
      this.zone.run(() => {
        const currentUserName = this.authService.currentLoggedUser?.userName;
        const filteredUsers = users.filter(u => u.userName !== currentUserName);
        this.onlineUsers.set(filteredUsers);

        const opened = this.currentOpenedChat();
        if (opened) {
          const refreshed = filteredUsers.find(u => u.id === opened.id);
          if (refreshed) {
            this.currentOpenedChat.set(refreshed);
          }
        }
      });
    });

    this.hubConnection.on('ReceiveMessage', (msg: Message) => {
      this.zone.run(() => {
        const mapped = this.mapMessage(msg);
        const opened = this.currentOpenedChat();
        const currentUserId = this.authService.currentLoggedUser?.id;

        const belongsToOpenedChat =
          !!opened &&
          ((msg.senderId === opened.id && msg.receiverId === currentUserId) ||
            (msg.senderId === currentUserId && msg.receiverId === opened.id));

        if (belongsToOpenedChat) {
          this.messages.update(m => [...m, mapped]);
          return;
        }

        this.queueNotification(msg);
      });
      const audio = new Audio('assets/messagepop.wav');
      audio.play();
    });


    this.hubConnection.on('UnreadMessages', (senderId: string, msgs: Message[]) => {
      this.zone.run(() => {
        const mapped = msgs.map(m => this.mapMessage(m));
        const opened = this.currentOpenedChat();


        if (opened?.id === senderId) {
          this.messages.update(m => [...m, ...mapped]);
        }


        this.onlineUsers.update(users =>
          users.map(u =>
            u.id === senderId ? { ...u, unreadCount: 0 } : u
          )
        );
      });
    });


    this.hubConnection.on('UserTyping', (userName: string) => {
      this.zone.run(() => this.updateTyping(userName, true));
    });

    this.hubConnection.on('UserStopTyping', (userName: string) => {
      this.zone.run(() => this.updateTyping(userName, false));
    });
  }

  async loadMessages(userId: string) {
    this.isLoadingMessages.set(true);

    try {
      const response = await firstValueFrom(
        this.chatApiService.getChatHistory(userId)
      );

      if (response.isSuccess && response.data) {
        const mapped = response.data.map(m => this.mapMessage(m));
        this.messages.set(mapped);
      }
    } catch (error) {
      console.error('Lỗi load tin nhắn:', error);
    } finally {
      this.isLoadingMessages.set(false);
    }
  }


  sendMessage(receiverId: string, content: string) {
    this.hubConnection?.invoke('SendMessage', { receiverId, content });
  }

  sendTyping(userName: string) {
    this.hubConnection?.invoke('NotifyTyping', userName);

    clearTimeout(this.typingTimeout);
    this.typingTimeout = setTimeout(() => {
      this.hubConnection?.invoke('StopTyping', userName);
    }, 1500);
  }


  updateTyping(userName: string, isTyping: boolean) {
    this.onlineUsers.update(users =>
      users.map(u =>
        u.userName === userName ? { ...u, isTyping } : u
      )
    );
  }

  status(userName: string): string {
    const user = this.onlineUsers().find(u => u.userName === userName);
    if (!user) return 'Không hoạt động';
    if (user.isTyping) return 'Đang nhập...';
    return user.isOnline ? 'Đang hoạt động' : 'Không hoạt động';
  }

  async disConnectConnection() {
    for (const timer of this.notificationTimers.values()) {
      clearTimeout(timer);
    }
    this.notificationTimers.clear();
    this.notificationQueue = [];
    this.messageNotifications.set([]);

    await this.hubConnection?.stop();
    this.hubConnection = null;
  }
}
