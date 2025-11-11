import { Event as PrismaEvent } from '@prisma/client';
import {
    ActivityPubMessage,
    Attendee,
    Comment,
    Follower
} from '../types.js';
import { BaseModel, Filter } from './BaseModel.js';

/**
 * Event document interface matching Mongoose IEvent
 */
export interface EventDocument {
  id: string;
  type: string;
  name: string;
  location: string;
  start: Date;
  end: Date;
  timezone: string;
  description: string;
  image?: string;
  url?: string;
  creatorEmail?: string;
  hostName?: string;
  viewPassword?: string;
  editPassword?: string;
  editToken?: string;
  eventGroupId?: number | null;
  usersCanAttend?: boolean;
  showUsersList?: boolean;
  usersCanComment?: boolean;
  firstLoad?: boolean;
  attendees?: Attendee[];
  maxAttendees?: number | null;
  comments?: Comment[];
  activityPubActor?: string;
  activityPubEvent?: string;
  publicKey?: string;
  privateKey?: string;
  followers?: Follower[];
  activityPubMessages?: ActivityPubMessage[];
  showOnPublicList?: boolean;
  createdAt?: Date;
  updatedAt?: Date;
  dbId?: number;
  
  // Mongoose-like methods
  save?: () => Promise<EventDocument>;
}

/**
 * Helper functions for parsing JSON fields
 */
function parseAttendees(json: any): Attendee[] {
  if (!json) return [];
  if (Array.isArray(json)) return json;
  return [];
}

function parseComments(json: any): Comment[] {
  if (!json) return [];
  if (Array.isArray(json)) return json;
  return [];
}

function parseFollowers(json: any): Follower[] {
  if (!json) return [];
  if (Array.isArray(json)) return json;
  return [];
}

function parseActivityPubMessages(json: any): ActivityPubMessage[] {
  if (!json) return [];
  if (Array.isArray(json)) return json;
  return [];
}

/**
 * EventModel - Mongoose-like adapter for Event using Prisma
 */
class EventModelClass extends BaseModel<PrismaEvent, EventDocument> {
  protected modelName = 'event';
  
  protected getDelegate() {
    return this.prisma.event;
  }
  
  protected getPrimaryKey(result: PrismaEvent) {
    return { id: result.id };
  }
  
  protected fromPrismaResult(result: PrismaEvent): EventDocument {
    return {
      dbId: result.dbId,
      id: result.id,
      type: result.type,
      name: result.name,
      location: result.location,
      start: result.start,
      end: result.end,
      timezone: result.timezone,
      description: result.description,
      image: result.image ?? undefined,
      url: result.url ?? undefined,
      creatorEmail: result.creatorEmail ?? undefined,
      hostName: result.hostName ?? undefined,
      viewPassword: result.viewPassword ?? undefined,
      editPassword: result.editPassword ?? undefined,
      editToken: result.editToken ?? undefined,
      eventGroupId: result.eventGroupId,
      usersCanAttend: result.usersCanAttend,
      showUsersList: result.showUsersList,
      usersCanComment: result.usersCanComment,
      firstLoad: result.firstLoad,
      attendees: parseAttendees(result.attendees),
      maxAttendees: result.maxAttendees,
      comments: parseComments(result.comments),
      activityPubActor: result.activityPubActor ?? undefined,
      activityPubEvent: result.activityPubEvent ?? undefined,
      publicKey: result.publicKey ?? undefined,
      privateKey: result.privateKey ?? undefined,
      followers: parseFollowers(result.followers),
      activityPubMessages: parseActivityPubMessages(result.activityPubMessages),
      showOnPublicList: result.showOnPublicList,
      createdAt: result.createdAt,
      updatedAt: result.updatedAt,
    };
  }
  
  protected toPrismaData(doc: Partial<EventDocument>): any {
    const data: any = {};
    
    // Simple string/boolean/number fields
    if (doc.id !== undefined) data.id = doc.id;
    if (doc.type !== undefined) data.type = doc.type;
    if (doc.name !== undefined) data.name = doc.name;
    if (doc.location !== undefined) data.location = doc.location;
    if (doc.start !== undefined) data.start = doc.start;
    if (doc.end !== undefined) data.end = doc.end;
    if (doc.timezone !== undefined) data.timezone = doc.timezone;
    if (doc.description !== undefined) data.description = doc.description;
    if (doc.image !== undefined) data.image = doc.image;
    if (doc.url !== undefined) data.url = doc.url;
    if (doc.creatorEmail !== undefined) data.creatorEmail = doc.creatorEmail;
    if (doc.hostName !== undefined) data.hostName = doc.hostName;
    if (doc.viewPassword !== undefined) data.viewPassword = doc.viewPassword;
    if (doc.editPassword !== undefined) data.editPassword = doc.editPassword;
    if (doc.editToken !== undefined) data.editToken = doc.editToken;
    if (doc.eventGroupId !== undefined) data.eventGroupId = doc.eventGroupId;
    if (doc.usersCanAttend !== undefined) data.usersCanAttend = doc.usersCanAttend;
    if (doc.showUsersList !== undefined) data.showUsersList = doc.showUsersList;
    if (doc.usersCanComment !== undefined) data.usersCanComment = doc.usersCanComment;
    if (doc.firstLoad !== undefined) data.firstLoad = doc.firstLoad;
    if (doc.maxAttendees !== undefined) data.maxAttendees = doc.maxAttendees;
    if (doc.activityPubActor !== undefined) data.activityPubActor = doc.activityPubActor;
    if (doc.activityPubEvent !== undefined) data.activityPubEvent = doc.activityPubEvent;
    if (doc.publicKey !== undefined) data.publicKey = doc.publicKey;
    if (doc.privateKey !== undefined) data.privateKey = doc.privateKey;
    if (doc.showOnPublicList !== undefined) data.showOnPublicList = doc.showOnPublicList;
    
    // JSON fields
    if (doc.attendees !== undefined) data.attendees = doc.attendees;
    if (doc.comments !== undefined) data.comments = doc.comments;
    if (doc.followers !== undefined) data.followers = doc.followers;
    if (doc.activityPubMessages !== undefined) data.activityPubMessages = doc.activityPubMessages;
    
    return data;
  }
  
  /**
   * Create a new event (Mongoose-like constructor pattern)
   */
  create(data: Omit<EventDocument, 'dbId' | 'createdAt' | 'updatedAt' | 'save'>): EventDocumentWithSave {
    const doc: EventDocumentWithSave = {
      ...data,
      attendees: data.attendees ?? [],
      comments: data.comments ?? [],
      followers: data.followers ?? [],
      activityPubMessages: data.activityPubMessages ?? [],
      usersCanAttend: data.usersCanAttend ?? false,
      showUsersList: data.showUsersList ?? false,
      usersCanComment: data.usersCanComment ?? false,
      firstLoad: data.firstLoad ?? true,
      showOnPublicList: data.showOnPublicList ?? false,
      save: async () => {
        const prismaData = this.toPrismaData(doc);
        const result = await this.prisma.event.create({ data: prismaData });
        return this.fromPrismaResult(result);
      }
    };
    
    return doc;
  }
  
  /**
   * Find with sorting
   */
  async findWithSort(
    filter: Filter<EventDocument> = {} as Filter<EventDocument>,
    sort?: { [key: string]: 1 | -1 | 'asc' | 'desc' },
    limit?: number
  ): Promise<EventDocument[]> {
    const where = this.buildWhereClause(filter);
    const orderBy = sort ? this.buildOrderBy(sort) : undefined;
    
    const results = await this.prisma.event.findMany({
      where,
      orderBy,
      take: limit
    });
    
    return results.map(r => this.fromPrismaResult(r));
  }
  
  /**
   * Find events with included event group
   */
  async findWithEventGroup(filter: Filter<EventDocument> = {} as Filter<EventDocument>): Promise<EventDocumentWithGroup[]> {
    const where = this.buildWhereClause(filter);
    
    const results = await this.prisma.event.findMany({
      where,
      include: { eventGroup: true }
    });
    
    return results.map(r => ({
      ...this.fromPrismaResult(r),
      eventGroup: r.eventGroup ? {
        dbId: r.eventGroup.dbId,
        id: r.eventGroup.id,
        name: r.eventGroup.name,
        description: r.eventGroup.description,
        image: r.eventGroup.image ?? undefined,
        url: r.eventGroup.url ?? undefined,
        creatorEmail: r.eventGroup.creatorEmail ?? undefined,
        hostName: r.eventGroup.hostName ?? undefined,
        editToken: r.eventGroup.editToken ?? undefined,
        firstLoad: r.eventGroup.firstLoad,
        showOnPublicList: r.eventGroup.showOnPublicList,
      } : undefined
    }));
  }
  
  private buildOrderBy(sort: { [key: string]: 1 | -1 | 'asc' | 'desc' }): any {
    const orderBy: any = {};
    for (const [key, value] of Object.entries(sort)) {
      orderBy[key] = value === 1 || value === 'asc' ? 'asc' : 'desc';
    }
    return orderBy;
  }
}

interface EventDocumentWithSave extends EventDocument {
  save: () => Promise<EventDocument>;
}

interface EventDocumentWithGroup extends EventDocument {
  eventGroup?: {
    dbId: number;
    id: string;
    name: string;
    description: string;
    image?: string;
    url?: string;
    creatorEmail?: string;
    hostName?: string;
    editToken?: string;
    firstLoad: boolean;
    showOnPublicList: boolean;
  };
}

export const EventModel = new EventModelClass();
