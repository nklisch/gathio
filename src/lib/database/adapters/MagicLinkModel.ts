import { MagicLink as PrismaMagicLink } from '@prisma/client';
import { BaseModel } from './BaseModel.js';

export type MagicLinkAction = 'createEvent';

/**
 * MagicLink document interface matching Mongoose MagicLink
 */
export interface MagicLinkDocument {
  email: string;
  token: string;
  expiryTime: Date;
  permittedActions: MagicLinkAction[];
  createdAt?: Date;
  dbId?: number;
  
  // Mongoose-like methods
  save?: () => Promise<MagicLinkDocument>;
}

/**
 * Helper function for parsing JSON fields
 */
function parsePermittedActions(json: any): MagicLinkAction[] {
  if (!json) return [];
  if (Array.isArray(json)) return json as MagicLinkAction[];
  return [];
}

/**
 * MagicLinkModel - Mongoose-like adapter for MagicLink using Prisma
 */
class MagicLinkModelClass extends BaseModel<PrismaMagicLink, MagicLinkDocument> {
  protected modelName = 'magicLink';
  
  protected getDelegate() {
    return this.prisma.magicLink;
  }
  
  protected getPrimaryKey(result: PrismaMagicLink) {
    return { dbId: result.dbId };
  }
  
  protected fromPrismaResult(result: PrismaMagicLink): MagicLinkDocument {
    return {
      dbId: result.dbId,
      email: result.email,
      token: result.token,
      expiryTime: result.expiryTime,
      permittedActions: parsePermittedActions(result.permittedActions),
      createdAt: result.createdAt,
    };
  }
  
  protected toPrismaData(doc: Partial<MagicLinkDocument>): any {
    const data: any = {};
    
    if (doc.email !== undefined) data.email = doc.email;
    if (doc.token !== undefined) data.token = doc.token;
    if (doc.expiryTime !== undefined) data.expiryTime = doc.expiryTime;
    if (doc.permittedActions !== undefined) data.permittedActions = doc.permittedActions;
    
    return data;
  }
  
  /**
   * Create a new magic link (Mongoose-like constructor pattern)
   */
  create(data: Omit<MagicLinkDocument, 'dbId' | 'createdAt' | 'save'>): MagicLinkDocumentWithSave {
    const doc: MagicLinkDocumentWithSave = {
      ...data,
      save: async () => {
        const prismaData = this.toPrismaData(doc);
        const result = await this.prisma.magicLink.create({ data: prismaData });
        return this.fromPrismaResult(result);
      }
    };
    
    return doc;
  }
}

interface MagicLinkDocumentWithSave extends MagicLinkDocument {
  save: () => Promise<MagicLinkDocument>;
}

export const MagicLinkModel = new MagicLinkModelClass();
