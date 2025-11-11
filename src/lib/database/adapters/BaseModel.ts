import { getPrismaClient } from '../client.js';

/**
 * MongoDB-style query operators
 */
export type QueryOperators<T> = {
  $gt?: T;
  $gte?: T;
  $lt?: T;
  $lte?: T;
  $ne?: T;
};

/**
 * Filter type that supports both direct values and operators
 */
export type FilterValue<T> = T | QueryOperators<T>;

/**
 * Generic filter type for querying
 */
export type Filter<T> = {
  [K in keyof T]?: T[K] extends Date
    ? FilterValue<Date>
    : T[K] extends number
    ? FilterValue<number>
    : T[K] extends string
    ? FilterValue<string>
    : T[K] extends boolean
    ? FilterValue<boolean>
    : T[K];
};

/**
 * Base model class that provides Mongoose-like interface over Prisma
 */
export abstract class BaseModel<TData, TDocument> {
  protected prisma = getPrismaClient();
  protected abstract modelName: string;
  
  /**
   * Convert Prisma result to document-like interface
   */
  protected abstract toPrismaData(doc: Partial<TDocument>): any;
  protected abstract fromPrismaResult(result: any): TDocument;
  
  /**
   * Get the Prisma delegate for this model
   */
  protected abstract getDelegate(): any;
  
  /**
   * Find a single document
   */
  async findOne(filter: Filter<TDocument>): Promise<TDocument | null> {
    const delegate = this.getDelegate();
    const where = this.buildWhereClause(filter);
    const result = await delegate.findFirst({ where });
    return result ? this.fromPrismaResult(result) : null;
  }
  
  /**
   * Find multiple documents
   */
  async find(filter: Filter<TDocument> = {} as Filter<TDocument>): Promise<TDocument[]> {
    const delegate = this.getDelegate();
    const where = this.buildWhereClause(filter);
    const results = await delegate.findMany({ where });
    return results.map((r: any) => this.fromPrismaResult(r));
  }
  
  /**
   * Update a single document and return the updated version
   */
  async findOneAndUpdate(
    filter: Filter<TDocument>,
    update: Partial<TDocument>,
    options?: { new?: boolean }
  ): Promise<TDocument | null> {
    const delegate = this.getDelegate();
    const where = this.buildWhereClause(filter);
    
    // First find to get the ID
    const existing = await delegate.findFirst({ where });
    if (!existing) return null;
    
    const data = this.toPrismaData(update);
    const result = await delegate.update({
      where: this.getPrimaryKey(existing),
      data
    });
    
    return this.fromPrismaResult(result);
  }
  
  /**
   * Update one document (without returning it)
   */
  async updateOne(
    filter: Filter<TDocument>,
    update: Partial<TDocument>
  ): Promise<{ modifiedCount: number }> {
    const delegate = this.getDelegate();
    const where = this.buildWhereClause(filter);
    
    const existing = await delegate.findFirst({ where });
    if (!existing) return { modifiedCount: 0 };
    
    const data = this.toPrismaData(update);
    await delegate.update({
      where: this.getPrimaryKey(existing),
      data
    });
    
    return { modifiedCount: 1 };
  }
  
  /**
   * Delete a single document
   */
  async deleteOne(filter: Filter<TDocument>): Promise<{ deletedCount: number }> {
    const delegate = this.getDelegate();
    const where = this.buildWhereClause(filter);
    
    const existing = await delegate.findFirst({ where });
    if (!existing) return { deletedCount: 0 };
    
    await delegate.delete({
      where: this.getPrimaryKey(existing)
    });
    
    return { deletedCount: 1 };
  }
  
  /**
   * Delete multiple documents
   */
  async deleteMany(filter: Filter<TDocument>): Promise<{ deletedCount: number }> {
    const delegate = this.getDelegate();
    const where = this.buildWhereClause(filter);
    
    const result = await delegate.deleteMany({ where });
    return { deletedCount: result.count };
  }
  
  /**
   * Build Prisma where clause from filter
   */
  protected buildWhereClause(filter: any): any {
    const where: any = {};
    
    for (const [key, value] of Object.entries(filter)) {
      if (value && typeof value === 'object' && !Array.isArray(value) && !(value instanceof Date)) {
        // Handle operators like { $gt, $lt, $lte, $gte }
        const operators: any = {};
        for (const [op, val] of Object.entries(value)) {
          if (op === '$gt') operators.gt = val;
          else if (op === '$gte') operators.gte = val;
          else if (op === '$lt') operators.lt = val;
          else if (op === '$lte') operators.lte = val;
          else if (op === '$ne') operators.not = val;
        }
        if (Object.keys(operators).length > 0) {
          where[key] = operators;
        } else {
          where[key] = value;
        }
      } else {
        where[key] = value;
      }
    }
    
    return where;
  }
  
  /**
   * Get primary key for update/delete operations
   */
  protected abstract getPrimaryKey(result: any): any;
}
