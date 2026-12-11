export interface CommunityMember {
  userId: string;
  name: string;
  picture: string;
  joinDate: string;
  lastSeen: string;
  online: boolean;
  bio: string;
}

export interface ChatMessage {
  id: string;
  senderId: string;
  senderName: string;
  text: string;
  time: string;
}

export type SheetView =
  | 'dashboard'
  | 'members'
  | 'profile'
  | 'stats'
  | 'products'
  | 'admin';
