import { Component, inject, OnInit, PLATFORM_ID } from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import { RouterOutlet } from '@angular/router';
import { VideoChatService } from './services/video-chat-service';
import { MatDialog } from '@angular/material/dialog'
import { VideoChat } from './video-chat/video-chat';
@Component({
  selector: 'app-root',
  imports: [RouterOutlet],
  templateUrl: './app.html',
})
export class App implements OnInit {
  private signalRService = inject(VideoChatService)
  private dialog = inject(MatDialog)
  private platformId = inject(PLATFORM_ID);

  ngOnInit(): void {
    if (!isPlatformBrowser(this.platformId)) {
      return;
    }
    this.signalRService.startConnection();
    this.subscribeToOffers();
  }
  private subscribeToOffers() {
    this.signalRService.offerReceived.subscribe((data) => {
      if (data) {
        const audio = new Audio("assets/phone-ring.wav");
        audio.play();
        this.dialog.open(VideoChat, {
          width: "400px",
          height: "600px",
          disableClose: false,
        });
        this.signalRService.remoteUserId = data.senderId;
        this.signalRService.incommingCall = true;
      }
    })
  }
}
