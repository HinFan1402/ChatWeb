export interface Message {
    id: number;
    senderId: string | null;
    receiverId: string | null;
    content: string | null;
    createdOn: string;
    isRead: boolean
    isMe: boolean
}