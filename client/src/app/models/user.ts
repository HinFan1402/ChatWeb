export interface User {
    id: string;
    profileImage?: string;
    fullName: string;
    isOnline: boolean;
    userName: string;
    unreadCount: number;
    isTyping: boolean;
}
