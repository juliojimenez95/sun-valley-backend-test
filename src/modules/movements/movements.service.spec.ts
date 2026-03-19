import { Test, TestingModule } from '@nestjs/testing';
import { MovementsService } from './movements.service';
import { PrismaService } from '../../database/prisma.service';
import { UnprocessableEntityException, ForbiddenException, NotFoundException } from '@nestjs/common';
import { MovementType, Role } from '@prisma/client';

// ─── Manual Prisma Mock ───────────────────────────────────────────────────────
const mockPrismaService = {
  movement: {
    groupBy: jest.fn(),
    create: jest.fn(),
    findMany: jest.fn(),
    count: jest.fn(),
  },
  warehouse: {
    findUnique: jest.fn(),
    findMany: jest.fn(),
  },
  product: {
    findUnique: jest.fn(),
    findMany: jest.fn(),
  },
  // $transaction must execute the callback immediately with the tx client
  $transaction: jest.fn().mockImplementation((callback) => callback(mockPrismaService)),
};

// ─── Shared Test Data ─────────────────────────────────────────────────────────
const WAREHOUSE_ID = 'warehouse-uuid-001';
const PRODUCT_ID   = 'product-uuid-001';
const USER_ID      = 'user-uuid-001';

const mockWarehouse = { id: WAREHOUSE_ID, name: 'Bodega Central', isActive: true, maxCapacity: 1000 };
const mockProduct   = { id: PRODUCT_ID, sku: 'PROD0001', name: 'Guantes', unit: 'par', minStock: 5 };
const mockAdminUser = { id: USER_ID, role: Role.ADMIN, warehouseId: null };

describe('MovementsService', () => {
  let service: MovementsService;

  beforeEach(async () => {
    // Reset all mocks before each test
    jest.clearAllMocks();

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        MovementsService,
        { provide: PrismaService, useValue: mockPrismaService },
      ],
    }).compile();

    service = module.get<MovementsService>(MovementsService);
  });

  // ─── Test 1: Register ENTRADA successfully ───────────────────────────────────
  describe('create() - ENTRADA', () => {
    it('should register an ENTRADA movement and return the created movement', async () => {
      const dto = { type: MovementType.ENTRADA, quantity: 20, productId: PRODUCT_ID, warehouseId: WAREHOUSE_ID };
      const expectedMovement = {
        id: 'movement-uuid-001',
        type: MovementType.ENTRADA,
        quantity: 20,
        productId: PRODUCT_ID,
        warehouseId: WAREHOUSE_ID,
        userId: USER_ID,
        date: new Date(),
        product: { id: PRODUCT_ID, sku: 'PROD0001', name: 'Guantes' },
        warehouse: { id: WAREHOUSE_ID, name: 'Bodega Central' },
        user: { id: USER_ID, name: 'Admin', email: 'admin@test.com' },
      };

      // Mocks: warehouse and product exist
      mockPrismaService.warehouse.findUnique.mockResolvedValue(mockWarehouse);
      mockPrismaService.product.findUnique.mockResolvedValue(mockProduct);
      // ENTRADA: groupBy not called for stock check — but movement.create is called inside $transaction
      mockPrismaService.movement.create.mockResolvedValue(expectedMovement);

      const result = await service.create(dto, mockAdminUser);

      expect(mockPrismaService.warehouse.findUnique).toHaveBeenCalledWith({ where: { id: WAREHOUSE_ID } });
      expect(mockPrismaService.product.findUnique).toHaveBeenCalledWith({ where: { id: PRODUCT_ID } });
      // groupBy should NOT be called for ENTRADA (no stock validation needed)
      expect(mockPrismaService.movement.groupBy).not.toHaveBeenCalled();
      // transaction should be called, and within it, movement.create
      expect(mockPrismaService.$transaction).toHaveBeenCalled();
      expect(mockPrismaService.movement.create).toHaveBeenCalled();
      expect(result).toEqual(expectedMovement);
    });
  });

  // ─── Test 2: SALIDA with insufficient stock → 422 ───────────────────────────
  describe('create() - SALIDA with insufficient stock', () => {
    it('should throw UnprocessableEntityException (422) when stock is less than requested quantity', async () => {
      const dto = { type: MovementType.SALIDA, quantity: 15, productId: PRODUCT_ID, warehouseId: WAREHOUSE_ID };

      // Mocks: warehouse and product exist
      mockPrismaService.warehouse.findUnique.mockResolvedValue(mockWarehouse);
      mockPrismaService.product.findUnique.mockResolvedValue(mockProduct);

      // groupBy returns stock of 10 (10 ENTRADA, 0 SALIDA) — insufficient for quantity 15
      mockPrismaService.movement.groupBy.mockResolvedValue([
        { type: MovementType.ENTRADA, _sum: { quantity: 10 } },
        { type: MovementType.SALIDA,  _sum: { quantity: 0 } },
      ]);

      await expect(service.create(dto, mockAdminUser)).rejects.toThrow(UnprocessableEntityException);
      await expect(service.create(dto, mockAdminUser)).rejects.toThrow(
        'Stock insuficiente. Stock actual: 10, Cantidad solicitada: 15',
      );

      // movement.create must NEVER be called when stock is insufficient
      expect(mockPrismaService.movement.create).not.toHaveBeenCalled();
    });
  });

  // ─── Test 3: SALIDA with sufficient stock → success ─────────────────────────
  describe('create() - SALIDA with sufficient stock', () => {
    it('should register a SALIDA movement when there is enough stock', async () => {
      const dto = { type: MovementType.SALIDA, quantity: 5, productId: PRODUCT_ID, warehouseId: WAREHOUSE_ID };
      const expectedMovement = {
        id: 'movement-uuid-002',
        type: MovementType.SALIDA,
        quantity: 5,
        productId: PRODUCT_ID,
        warehouseId: WAREHOUSE_ID,
        userId: USER_ID,
        date: new Date(),
        product: { id: PRODUCT_ID, sku: 'PROD0001', name: 'Guantes' },
        warehouse: { id: WAREHOUSE_ID, name: 'Bodega Central' },
        user: { id: USER_ID, name: 'Admin', email: 'admin@test.com' },
      };

      mockPrismaService.warehouse.findUnique.mockResolvedValue(mockWarehouse);
      mockPrismaService.product.findUnique.mockResolvedValue(mockProduct);
      // Stock = 20 ENTRADA - 0 SALIDA = 20, which is >= 5 requested
      mockPrismaService.movement.groupBy.mockResolvedValue([
        { type: MovementType.ENTRADA, _sum: { quantity: 20 } },
        { type: MovementType.SALIDA,  _sum: { quantity: 0 } },
      ]);
      mockPrismaService.movement.create.mockResolvedValue(expectedMovement);

      const result = await service.create(dto, mockAdminUser);

      expect(mockPrismaService.movement.groupBy).toHaveBeenCalled();
      expect(mockPrismaService.$transaction).toHaveBeenCalled();
      expect(result).toEqual(expectedMovement);
    });
  });

  // ─── Test 4: OPERATOR restricted to their own warehouse ─────────────────────
  describe('create() - OPERATOR warehouse restriction', () => {
    it('should throw ForbiddenException when OPERATOR tries a different warehouse', async () => {
      const operatorUser = { id: USER_ID, role: Role.OPERATOR, warehouseId: 'other-warehouse-id' };
      const dto = { type: MovementType.ENTRADA, quantity: 5, productId: PRODUCT_ID, warehouseId: WAREHOUSE_ID };

      await expect(service.create(dto, operatorUser)).rejects.toThrow(ForbiddenException);
    });

    it('should allow OPERATOR to register in their own warehouse', async () => {
      const operatorUser = { id: USER_ID, role: Role.OPERATOR, warehouseId: WAREHOUSE_ID };
      const dto = { type: MovementType.ENTRADA, quantity: 5, productId: PRODUCT_ID, warehouseId: WAREHOUSE_ID };
      const expectedMovement = { id: 'movement-uuid-003', type: MovementType.ENTRADA, quantity: 5 };

      mockPrismaService.warehouse.findUnique.mockResolvedValue(mockWarehouse);
      mockPrismaService.product.findUnique.mockResolvedValue(mockProduct);
      mockPrismaService.movement.create.mockResolvedValue(expectedMovement);

      const result = await service.create(dto, operatorUser);
      expect(result).toEqual(expectedMovement);
    });
  });

  // ─── Test 5: 404 when warehouse not found ───────────────────────────────────
  describe('create() - not found', () => {
    it('should throw NotFoundException when warehouse does not exist', async () => {
      const dto = { type: MovementType.ENTRADA, quantity: 5, productId: PRODUCT_ID, warehouseId: 'bad-id' };
      mockPrismaService.warehouse.findUnique.mockResolvedValue(null);

      await expect(service.create(dto, mockAdminUser)).rejects.toThrow(NotFoundException);
    });

    it('should throw NotFoundException when product does not exist', async () => {
      const dto = { type: MovementType.ENTRADA, quantity: 5, productId: 'bad-product-id', warehouseId: WAREHOUSE_ID };
      mockPrismaService.warehouse.findUnique.mockResolvedValue(mockWarehouse);
      mockPrismaService.product.findUnique.mockResolvedValue(null);

      await expect(service.create(dto, mockAdminUser)).rejects.toThrow(NotFoundException);
    });
  });
});
