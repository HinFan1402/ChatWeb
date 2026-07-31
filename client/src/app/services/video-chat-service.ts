import { inject, Injectable } from '@angular/core';
import { HubConnection, HubConnectionBuilder, HubConnectionState } from '@microsoft/signalr';
import { AuthService } from './auth-service';
import { BehaviorSubject } from 'rxjs';

@Injectable({
  providedIn: 'root',
})
export class VideoChatService {
  private hubUrl = "http://localhost:5072/hub/video";
  public hubConnection!: HubConnection;
  private authService = inject(AuthService);

  public incommingCall = false;
  public isCallActive = false;
  public remoteUserId = "";

  public offerReceived = new BehaviorSubject<{ senderId: string, offer: RTCSessionDescriptionInit } | null>(null);
  public anwerReceived = new BehaviorSubject<{ senderId: string, answer: RTCSessionDescriptionInit } | null>(null);
  public iceCandidateReceived = new BehaviorSubject<{ senderId: string, iceCandidate: RTCIceCandidate } | null>(null);
  private isConnectionInitialized = false;

  startConnection() {
    if (this.hubConnection && (this.hubConnection.state === HubConnectionState.Connected || this.hubConnection.state === HubConnectionState.Connecting)) {
      return;
    }

    if (!this.hubConnection) {
      this.hubConnection = new HubConnectionBuilder()
        .withUrl(this.hubUrl, {
          accessTokenFactory: () => this.authService.getAccessToken
        }).withAutomaticReconnect()
        .build();
    }

    if (!this.isConnectionInitialized) {
      this.hubConnection.on("ReceiveOffer", (senderId, offer) => {
        this.offerReceived.next({ senderId, offer: JSON.parse(offer) });
      })
      this.hubConnection.on("ReceiveAnswer", (senderId, answer) => {
        this.anwerReceived.next({ senderId, answer: JSON.parse(answer) });
      })
      this.hubConnection.on("ReceiveIceCandidate", (senderId, candidate) => {
        this.iceCandidateReceived.next({ senderId, iceCandidate: JSON.parse(candidate) });
      })

      this.isConnectionInitialized = true;
    }

    this.hubConnection.start().catch((err) => console.error("SignalRConnectionError", err));
  }

  private ensureConnection(): boolean {
    return !!this.hubConnection && this.hubConnection.state === HubConnectionState.Connected;
  }

  sendOffer(receiverId: string, offer: RTCSessionDescriptionInit) {
    if (!this.ensureConnection()) {
      return;
    }
    this.hubConnection.invoke(
      "SendOffer",
      receiverId,
      JSON.stringify(offer)
    );
  }

  sendAnswer(receiverId: string, answer: RTCSessionDescriptionInit) {
    if (!this.ensureConnection()) {
      return;
    }
    this.hubConnection.invoke(
      "SendAnswer",
      receiverId,
      JSON.stringify(answer)
    );
  }

  sendIceCandidate(receiverId: string, candidate: RTCIceCandidate) {
    if (!this.ensureConnection()) {
      return;
    }
    this.hubConnection.invoke(
      "SendIceCandidate",
      receiverId,
      JSON.stringify(candidate)
    );
  }

  endCall(receiverId: string) {
    if (!this.ensureConnection()) {
      return;
    }
    this.hubConnection.invoke("Endcall", receiverId);
  }
}
