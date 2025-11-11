import { EventGroup as PrismaEventGroup } from '@prisma/client';
import { Subscriber } from '../types.js';
import { BaseModel } from './BaseModel.js';

/**
 * EventGroup document interface matching Mongoose IEventGroup
 */
export interface EventGroupDocument {
  id: string;
  name: string;
  description: string;
  image?: string;
  url?: string;
  creatorEmail?: string;
  hostName?: string;
  editToken?: string;
  firstLoad?: boolean;
  subscribers?: Subscriber[];
  showOnPublicList?: boolean;
  createdAt?: Date;
  updatedAt?: Date;
  dbId?: number;
  
  // Mongoose-like methods
  save?: () => Promise<EventGroupDocument>;
}

/**
 * Helper function for parsing JSON fields
 */
function parseSubscribers(json: any): Subscriber[] {
  if (!json) return [];
  if (Array.isArray(json)) return json;
  return [];
}

/**
 * EventGroupModel - Mongoose-like adapter for EventGroup using Prisma
 */
class EventGroupModelClass extends BaseModel<PrismaEventGroup, EventGroupDocument> {
  protected modelName = 'eventGroup';
  
  protected getDelegate() {
    return this.prisma.eventGroup;
  }
  
  protected getPrimaryKey(result: PrismaEventGroup) {
    return { id: result.id };
  }
  
  protected fromPrismaResult(result: PrismaEventGroup): EventGroupDocument {
    return {
      dbId: result.dbId,
      id: result.id,
      name: result.name,
      description: result.description,
      image: result.image ?? undefined,
      url: result.url ?? undefined,
      creatorEmail: result.creatorEmail ?? undefined,
      hostName: result.hostName ?? undefined,
      editToken: result.editToken ?? undefined,
      firstLoad: result.firstLoad,
      subscribers: parseSubscribers(result.subscribers),
      showOnPublicList: result.showOnPublicList,
      createdAt: result.createdAt,
      updatedAt: result.updatedAt,
    };
  }
  
  protected toPrismaData(doc: Partial<EventGroupDocument>): any {
    const data: any = {};
    
    if (doc.id !== undefined) data.id = doc.id;
    if (doc.name !== undefined) data.name = doc.name;
    if (doc.description !== undefined) data.description = doc.description;
    if (doc.image !== undefined) data.image = doc.image;
    if (doc.url !== undefined) data.url = doc.url;
    if (doc.creatorEmail !== undefined) data.creatorEmail = doc.creatorEmail;
    if (doc.hostName !== undefined) data.hostName = doc.hostName;
    if (doc.editToken !== undefined) data.editToken = doc.editToken;
    if (doc.firstLoad !== undefined) data.firstLoad = doc.firstLoad;
    if (doc.showOnPublicList !== undefined) data.showOnPublicList = doc.showOnPublicList;
    
    // JSON fields
    if (doc.subscribers !== undefined) data.subscribers = doc.subscribers;
    
    return data;
  }
  
  /**
   * Create a new event group (Mongoose-like constructor pattern)
   */
  create(data: Omit<EventGroupDocument, 'dbId' | 'createdAt' | 'updatedAt' | 'save'>): EventGroupDocumentWithSave {
    const doc: EventGroupDocumentWithSave = {
      ...data,
      subscribers: data.subscribers ?? [],
      firstLoad: data.firstLoad ?? true,
      showOnPublicList: data.showOnPublicList ?? false,
      save: async () => {
        const prismaData = this.toPrismaData(doc);
        const result = await this.prisma.eventGroup.create({ data: prismaData });
        return this.fromPrismaResult(result);
      }
    };
    
    return doc;
  }
}

interface EventGroupDocumentWithSave extends EventGroupDocument {
  save: () => Promise<EventGroupDocument>;
}

export const EventGroupModel = new EventGroupModelClass();
