import { Log as PrismaLog } from '@prisma/client';
import { BaseModel } from './BaseModel.js';

/**
 * Log document interface matching Mongoose ILog
 */
export interface LogDocument {
  status: string;
  process: string;
  message: string;
  timestamp: Date;
  dbId?: number;
  
  // Mongoose-like methods
  save?: () => Promise<LogDocument>;
}

/**
 * LogModel - Mongoose-like adapter for Log using Prisma
 */
class LogModelClass extends BaseModel<PrismaLog, LogDocument> {
  protected modelName = 'log';
  
  protected getDelegate() {
    return this.prisma.log;
  }
  
  protected getPrimaryKey(result: PrismaLog) {
    return { dbId: result.dbId };
  }
  
  protected fromPrismaResult(result: PrismaLog): LogDocument {
    return {
      dbId: result.dbId,
      status: result.status,
      process: result.process,
      message: result.message,
      timestamp: result.timestamp,
    };
  }
  
  protected toPrismaData(doc: Partial<LogDocument>): any {
    const data: any = {};
    
    if (doc.status !== undefined) data.status = doc.status;
    if (doc.process !== undefined) data.process = doc.process;
    if (doc.message !== undefined) data.message = doc.message;
    if (doc.timestamp !== undefined) data.timestamp = doc.timestamp;
    
    return data;
  }
  
  /**
   * Create a new log (Mongoose-like constructor pattern)
   */
  create(data: Omit<LogDocument, 'dbId' | 'save'>): LogDocumentWithSave {
    const doc: LogDocumentWithSave = {
      ...data,
      save: async () => {
        const prismaData = this.toPrismaData(doc);
        const result = await this.prisma.log.create({ data: prismaData });
        return this.fromPrismaResult(result);
      }
    };
    
    return doc;
  }
}

interface LogDocumentWithSave extends LogDocument {
  save: () => Promise<LogDocument>;
}

export const LogModel = new LogModelClass();
