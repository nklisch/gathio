// TypeScript types for JSON fields in Prisma schema

export interface Attendee {
  name: string;
  status?: string;
  email?: string;
  removalPassword?: string;
  id?: string;
  number?: number;
  visibility?: 'public' | 'private';
  created?: string;
  _id?: string;
}

export interface Reply {
  id: string;
  author: string;
  content: string;
  timestamp: string;
}

export interface Comment {
  id: string;
  author: string;
  content: string;
  timestamp: string;
  activityJson?: string;
  actorJson?: string;
  activityId?: string;
  actorId?: string;
  replies?: Reply[];
}

export interface Follower {
  followId?: string;
  actorId?: string;
  actorJson?: string;
  name?: string;
}

export interface ActivityPubMessage {
  id?: string;
  content?: string;
}

export interface Subscriber {
  email?: string;
}
