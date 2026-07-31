import { Component, ElementRef, inject, OnDestroy, OnInit, ViewChild } from '@angular/core';
import { MatIcon } from '@angular/material/icon';
import { VideoChatService } from '../services/video-chat-service';
import { MatDialogRef } from '@angular/material/dialog';
import { ChatService } from '../services/chat-service';
import { Subscription } from 'rxjs';

@Component({
  selector: 'app-video-chat',
  imports: [MatIcon],
  template: ` <div class="relative h-full w-full">

  <video class="w-32 absolute right-5 top-4 h-52 object-cover border-red-500 border-2 rounded-lg"
    #localVideo autoplay playsInline>
  </video>

  <video class="w-full h-full object-cover bg-slate-800"
    #remoteVideo autoplay playsInline>
  </video>

  <div class="absolute bottom-10 left-0 right-0 z-50 flex justify-center space-x-3 p-4">
  @if(signalRService.incommingCall){
  <button class="bg-green-500 flex items-center gap-2 hover:bg-gray-700 shadow-xl text-white font-bold py-2 px-4 rounded-full"
    (click)="acceptCall()">
      <mat-icon>
        call
      </mat-icon>
      Chấp nhận
    </button>

     <button class="bg-red-500 flex items-center gap-2 hover:bg-gray-700 shadow-xl text-white font-bold py-2 px-4 rounded-full"
     (click)="declineCall()">
      <mat-icon>
        call_end
      </mat-icon>
      Từ chối
    </button>
  }
  @if(!signalRService.incommingCall && !this.signalRService.isCallActive){
    <button class="bg-green-500 flex items-center gap-2 hover:bg-gray-700 shadow-xl text-white font-bold py-2 px-4 rounded-full"
    (click)="startCall()">
      <mat-icon>
        call
      </mat-icon>
      Gọi video
    </button>
  }
  @if(!signalRService.incommingCall){
     <button class="bg-red-500 flex items-center gap-2 hover:bg-gray-700 shadow-xl text-white font-bold py-2 px-4 rounded-full"
    (click)="endcall()">
      <mat-icon>
        call_end
      </mat-icon>
      Kết thúc
    </button>
  }
  </div>

</div> `,
})
export class VideoChat implements OnInit, OnDestroy {
  @ViewChild("localVideo") localVideo!: ElementRef<HTMLVideoElement>;
  @ViewChild("remoteVideo") remoteVideo!: ElementRef<HTMLVideoElement>;

  private peerConnection!: RTCPeerConnection;
  signalRService = inject(VideoChatService)
  private chatService = inject(ChatService);
  private dialogRef: MatDialogRef<VideoChat> = inject(MatDialogRef)
  private subscriptions: Subscription[] = [];
  private callStartedAt: number | null = null;
  private isClosed = false;

  ngOnInit(): void {
    this.setupPeerConnection();
    this.startLocalVideo();
    this.signalRService.startConnection();
    this.setupSignalListeners();
  }

  ngOnDestroy(): void {
    for (const subscription of this.subscriptions) {
      subscription.unsubscribe();
    }
  }

  setupSignalListeners() {

    this.signalRService.hubConnection.on("CallEnded", () => {
      this.terminateCall(false, false);
    });

    const answerSub = this.signalRService.anwerReceived.subscribe(async (data) => {
      if (data) {
        if (this.peerConnection.signalingState !== 'have-local-offer') {
          return;
        }

        if (!this.callStartedAt) {
          this.callStartedAt = Date.now();
        }

        await this.peerConnection.setRemoteDescription(
          new RTCSessionDescription(data.answer)
        );
      }
    });
    this.subscriptions.push(answerSub);

    const candidateSub = this.signalRService.iceCandidateReceived.subscribe(async (data) => {
      if (data) {
        try {
          await this.peerConnection.addIceCandidate(
            new RTCIceCandidate(data.iceCandidate)
          );
        } catch (error) {
          console.error('AddIceCandidateError', error);
        }
      }
    });
    this.subscriptions.push(candidateSub);

  }
  declineCall() {
    this.terminateCall(true, false);
  }
  async acceptCall() {

    this.signalRService.incommingCall = false;
    this.signalRService.isCallActive = true;
    this.callStartedAt = Date.now();

    const offer = this.signalRService.offerReceived.getValue()?.offer;

    if (offer) {

      await this.peerConnection.setRemoteDescription(
        new RTCSessionDescription(offer)
      );

      const answer = await this.peerConnection.createAnswer();

      await this.peerConnection.setLocalDescription(answer);

      this.signalRService.sendAnswer(
        this.signalRService.remoteUserId,
        answer
      );
    }
  }
  async startCall() {
    if (!this.signalRService.remoteUserId) {
      return;
    }
    this.signalRService.isCallActive = true;
    this.callStartedAt = Date.now();
    const offer = await this.peerConnection.createOffer();

    await this.peerConnection.setLocalDescription(offer);
    this.signalRService.sendOffer(this.signalRService.remoteUserId, offer)
  }
  setupPeerConnection() {
    this.peerConnection = new RTCPeerConnection({
      iceServers: [{ urls: 'stun:stun.l.google.com:19302' }, {
        urls: 'stun:stun.services.mozilla.com'
      }]
    });
    this.peerConnection.onicecandidate = (event) => {
      if (event.candidate) {
        this.signalRService.sendIceCandidate(this.signalRService.remoteUserId, event.candidate)

      }
    }
    this.peerConnection.ontrack = (event) => {
      this.remoteVideo.nativeElement.srcObject = event.streams[0];
    }
  }
  async startLocalVideo() {
    const stream = await navigator.mediaDevices.getUserMedia({
      video: true,
      audio: true,
    });
    this.localVideo.nativeElement.srcObject = stream;
    stream.getTracks()
      .forEach((track) => this.peerConnection.addTrack(track, stream));
  }
  endcall() {
    this.terminateCall(true, true);
  }

  private terminateCall(notifyRemote: boolean, shouldSendDurationMessage: boolean) {
    if (this.isClosed) {
      return;
    }
    this.isClosed = true;

    const receiverId = this.signalRService.remoteUserId;
    const durationSeconds = this.getCallDurationSeconds();

    if (notifyRemote && receiverId) {
      this.signalRService.endCall(receiverId);
    }

    if (shouldSendDurationMessage && receiverId && durationSeconds > 0) {
      this.chatService.sendMessage(receiverId, this.buildCallSummary(durationSeconds));
    }

    this.signalRService.isCallActive = false;
    this.signalRService.incommingCall = false;
    this.signalRService.remoteUserId = '';

    if (this.peerConnection) {
      this.peerConnection.close();
    }

    const stream = this.localVideo?.nativeElement?.srcObject as MediaStream | null;
    if (stream) {
      stream.getTracks().forEach((track) => track.stop());
    }

    if (this.localVideo?.nativeElement) {
      this.localVideo.nativeElement.srcObject = null;
    }
    if (this.remoteVideo?.nativeElement) {
      this.remoteVideo.nativeElement.srcObject = null;
    }

    this.dialogRef.close();
  }

  private getCallDurationSeconds(): number {
    if (!this.callStartedAt) {
      return 0;
    }

    return Math.max(0, Math.floor((Date.now() - this.callStartedAt) / 1000));
  }

  private buildCallSummary(seconds: number): string {
    if (seconds < 60) {
      return `Cuoc goi video keo dai ${seconds} giay`;
    }

    const minutes = Math.floor(seconds / 60);
    const remainSeconds = seconds % 60;
    if (remainSeconds === 0) {
      return `Cuoc goi video keo dai ${minutes} phut`;
    }

    return `Cuoc goi video keo dai ${minutes} phut ${remainSeconds} giay`;
  }

}
