import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../database/prisma.service';
import { MovementType } from '@prisma/client';

interface HistoryFilters {
  warehouseId?: string;
  type?: MovementType;
  startDate?: string;
  endDate?: string;
  page?: number;
  limit?: number;
}

@Injectable()
export class ReportsService {
  constructor(private readonly prisma: PrismaService) {}

  // ─── Helper: calculate product stock in a warehouse ───────────────────────
  private async calcStock(productId: string, warehouseId: string): Promise<number> {
    const agg = await this.prisma.movement.groupBy({
      by: ['type'],
      where: { productId, warehouseId },
      _sum: { quantity: true },
    });
    let stock = 0;
    for (const row of agg) {
      if (row.type === MovementType.ENTRADA) stock += row._sum.quantity ?? 0;
      if (row.type === MovementType.SALIDA) stock -= row._sum.quantity ?? 0;
    }
    return stock;
  }

  // ─── GET /reports/stock/:warehouseId ─────────────────────────────────────
  // Only includes products that have at least one movement in this warehouse
  async getStockByWarehouse(warehouseId: string) {
    const warehouse = await this.prisma.warehouse.findUnique({ where: { id: warehouseId } });
    if (!warehouse) throw new NotFoundException(`Warehouse ${warehouseId} not found`);

    // Find distinct productIds that have movements in this warehouse (efficient query)
    const productIds = await this.prisma.movement.findMany({
      where: { warehouseId },
      select: { productId: true },
      distinct: ['productId'],
    });

    if (productIds.length === 0) {
      return { warehouse: { id: warehouse.id, name: warehouse.name }, products: [], total: 0 };
    }

    const ids = productIds.map((m) => m.productId);
    const products = await this.prisma.product.findMany({
      where: { id: { in: ids } },
    });

    // Calculate stock per product using groupBy aggregation
    const stockData = await this.prisma.movement.groupBy({
      by: ['productId', 'type'],
      where: { warehouseId, productId: { in: ids } },
      _sum: { quantity: true },
    });

    // Build a stock map
    const stockMap = new Map<string, number>();
    for (const row of stockData) {
      const current = stockMap.get(row.productId) ?? 0;
      if (row.type === MovementType.ENTRADA) stockMap.set(row.productId, current + (row._sum.quantity ?? 0));
      if (row.type === MovementType.SALIDA) stockMap.set(row.productId, current - (row._sum.quantity ?? 0));
    }

    const result = products.map((p) => ({
      id: p.id,
      sku: p.sku,
      name: p.name,
      unit: p.unit,
      minStock: p.minStock,
      currentStock: stockMap.get(p.id) ?? 0,
      belowMinimum: (stockMap.get(p.id) ?? 0) < p.minStock,
    }));

    return {
      warehouse: { id: warehouse.id, name: warehouse.name, maxCapacity: warehouse.maxCapacity },
      products: result,
      total: result.length,
    };
  }

  // ─── GET /reports/movements/:productId ───────────────────────────────────
  async getMovementHistory(productId: string, filters: HistoryFilters) {
    const product = await this.prisma.product.findUnique({ where: { id: productId } });
    if (!product) throw new NotFoundException(`Product ${productId} not found`);

    const where: any = { productId };
    if (filters.warehouseId) where.warehouseId = filters.warehouseId;
    if (filters.type) where.type = filters.type;
    if (filters.startDate || filters.endDate) {
      where.date = {};
      if (filters.startDate) where.date.gte = new Date(filters.startDate);
      if (filters.endDate) where.date.lte = new Date(filters.endDate);
    }

    const page = Math.max(1, filters.page ?? 1);
    const limit = Math.min(100, Math.max(1, filters.limit ?? 10));
    const skip = (page - 1) * limit;

    const [movements, total] = await Promise.all([
      this.prisma.movement.findMany({
        where,
        include: {
          warehouse: { select: { id: true, name: true } },
          user: { select: { id: true, name: true, email: true } },
        },
        orderBy: { date: 'desc' },
        skip,
        take: limit,
      }),
      this.prisma.movement.count({ where }),
    ]);

    return {
      product: { id: product.id, sku: product.sku, name: product.name },
      movements,
      pagination: {
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit),
        hasNext: page < Math.ceil(total / limit),
      },
    };
  }

  // ─── GET /reports/alerts ─────────────────────────────────────────────────
  async getStockAlerts() {
    const [products, warehouses] = await Promise.all([
      this.prisma.product.findMany(),
      this.prisma.warehouse.findMany({ where: { isActive: true } }),
    ]);

    // Fetch all stock data in one aggregated query
    const allStock = await this.prisma.movement.groupBy({
      by: ['productId', 'warehouseId', 'type'],
      _sum: { quantity: true },
    });

    // Build a lookup map: "productId|warehouseId" => stock
    const stockMap = new Map<string, number>();
    for (const row of allStock) {
      const key = `${row.productId}|${row.warehouseId}`;
      const current = stockMap.get(key) ?? 0;
      if (row.type === MovementType.ENTRADA) stockMap.set(key, current + (row._sum.quantity ?? 0));
      if (row.type === MovementType.SALIDA) stockMap.set(key, current - (row._sum.quantity ?? 0));
    }

    const alerts: any[] = [];
    for (const product of products) {
      for (const warehouse of warehouses) {
        const key = `${product.id}|${warehouse.id}`;
        const stock = stockMap.get(key) ?? 0;
        if (stock < product.minStock) {
          alerts.push({
            product: { id: product.id, sku: product.sku, name: product.name, minStock: product.minStock },
            warehouse: { id: warehouse.id, name: warehouse.name },
            currentStock: stock,
            deficit: product.minStock - stock,
          });
        }
      }
    }

    return { alerts, total: alerts.length };
  }
}
