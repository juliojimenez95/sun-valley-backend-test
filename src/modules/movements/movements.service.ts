import {
  Injectable,
  ForbiddenException,
  NotFoundException,
  UnprocessableEntityException,
} from '@nestjs/common';
import { PrismaService } from '../../database/prisma.service';
import { CreateMovementDto } from './dto/create-movement.dto';
import { FilterMovementDto } from './dto/filter-movement.dto';
import { MovementType, Role } from '@prisma/client';

@Injectable()
export class MovementsService {
  constructor(private readonly prisma: PrismaService) { }

  // ─── Helper: calculate current stock of a product in a warehouse ───────────
  private async calcStock(productId: string, warehouseId: string): Promise<number> {
    const agg = await this.prisma.movement.groupBy({
      by: ['type'],
      where: { productId, warehouseId },
      _sum: { quantity: true },
    });

    const stock = agg.reduce((acc, row) => {
      if (row.type === MovementType.ENTRADA) return acc + (row._sum.quantity ?? 0);
      if (row.type === MovementType.SALIDA) return acc - (row._sum.quantity ?? 0);
      return acc;
    }, 0);

    return stock;

  }

  // ─── POST /movements ────────────────────────────────────────────────────────
  async create(dto: CreateMovementDto, requestingUser: { id: string; role: Role; warehouseId?: string | null }) {
    // 1. Operator restriction: must operate on their own warehouse
    if (requestingUser.role === Role.OPERATOR) {
      if (requestingUser.warehouseId !== dto.warehouseId) {
        throw new ForbiddenException('OPERATORs can only register movements in their assigned warehouse');
      }
    }

    // 2. Verify warehouse exists
    const warehouse = await this.prisma.warehouse.findUnique({ where: { id: dto.warehouseId } });
    if (!warehouse) throw new NotFoundException(`Warehouse ${dto.warehouseId} not found`);

    // 3. Verify product exists
    const product = await this.prisma.product.findUnique({ where: { id: dto.productId } });
    if (!product) throw new NotFoundException(`Product ${dto.productId} not found`);

    // 4. For SALIDA: validate sufficient stock
    if (dto.type === MovementType.SALIDA) {
      const currentStock = await this.calcStock(dto.productId, dto.warehouseId);
      if (currentStock < dto.quantity) {
        throw new UnprocessableEntityException(
          `Stock insuficiente. Stock actual: ${currentStock}, Cantidad solicitada: ${dto.quantity}`,
        );
      }
    }

    // 5. Persist inside a DB transaction
    return this.prisma.$transaction(async (tx) => {
      const movement = await tx.movement.create({
        data: {
          type: dto.type,
          quantity: dto.quantity,
          notes: dto.notes,
          productId: dto.productId,
          warehouseId: dto.warehouseId,
          userId: requestingUser.id,
        },
        include: {
          product: { select: { id: true, sku: true, name: true } },
          warehouse: { select: { id: true, name: true } },
          user: { select: { id: true, name: true, email: true } },
        },
      });
      return movement;
    });
  }

  // ─── GET /movements/history/:productId ─────────────────────────────────────
  async getProductHistory(productId: string, filters: FilterMovementDto) {
    const product = await this.prisma.product.findUnique({ where: { id: productId } });
    if (!product) throw new NotFoundException(`Product ${productId} not found`);

    const where: any = { productId };
    if (filters.warehouseId) where.warehouseId = filters.warehouseId;
    if (filters.type) where.type = filters.type;
    if (filters.dateFrom || filters.dateTo) {
      where.date = {};
      if (filters.dateFrom) where.date.gte = new Date(filters.dateFrom);
      if (filters.dateTo) where.date.lte = new Date(filters.dateTo);
    }

    const page = filters.page ?? 1;
    const limit = filters.limit ?? 10;
    const skip = (page - 1) * limit;

    const [data, total] = await Promise.all([
      this.prisma.movement.findMany({
        where,
        include: {
          product: { select: { sku: true, name: true } },
          warehouse: { select: { name: true } },
          user: { select: { name: true } },
        },
        orderBy: { date: 'desc' },
        skip,
        take: limit,
      }),
      this.prisma.movement.count({ where }),
    ]);

    return { data, total, page, limit, pages: Math.ceil(total / limit) };
  }

  // ─── GET /movements/stock/:warehouseId ─────────────────────────────────────
  async getWarehouseStock(warehouseId: string) {
    const warehouse = await this.prisma.warehouse.findUnique({ where: { id: warehouseId } });
    if (!warehouse) throw new NotFoundException(`Warehouse ${warehouseId} not found`);

    const products = await this.prisma.product.findMany();

    const stockList = await Promise.all(
      products.map(async (p) => {
        const stock = await this.calcStock(p.id, warehouseId);
        return { product: { id: p.id, sku: p.sku, name: p.name, unit: p.unit, minStock: p.minStock }, stock };
      }),
    );

    return { warehouse: { id: warehouse.id, name: warehouse.name }, products: stockList };
  }

  // ─── GET /movements/below-minimum ─────────────────────────────────────────
  async getBelowMinimumStock() {
    const products = await this.prisma.product.findMany();
    const warehouses = await this.prisma.warehouse.findMany({ where: { isActive: true } });

    const alerts: any[] = [];

    for (const product of products) {
      for (const warehouse of warehouses) {
        const stock = await this.calcStock(product.id, warehouse.id);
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

    return alerts;
  }
}
