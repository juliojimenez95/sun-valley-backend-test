import { Controller, Get, Param, Query, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiQuery, ApiTags } from '@nestjs/swagger';
import { ReportsService } from './reports.service';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { Roles } from '../../common/decorators/roles.decorator';
import { Role, MovementType } from '@prisma/client';

@ApiTags('Reports')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(Role.ADMIN, Role.OPERATOR)
@Controller('reports')
export class ReportsController {
  constructor(private readonly reportsService: ReportsService) {}

  @Get('stock/:warehouseId')
  @ApiOperation({ summary: 'Stock actual por bodega — solo productos con movimientos registrados' })
  getStockByWarehouse(@Param('warehouseId') warehouseId: string) {
    return this.reportsService.getStockByWarehouse(warehouseId);
  }

  @Get('movements/:productId')
  @ApiOperation({ summary: 'Historial de movimientos de un producto con filtros y paginación' })
  @ApiQuery({ name: 'warehouseId', required: false, description: 'Filter by warehouse UUID' })
  @ApiQuery({ name: 'type', required: false, enum: MovementType, description: 'Filter by ENTRADA or SALIDA' })
  @ApiQuery({ name: 'startDate', required: false, description: 'Start date (ISO 8601, e.g. 2026-01-01)' })
  @ApiQuery({ name: 'endDate', required: false, description: 'End date (ISO 8601, e.g. 2026-12-31)' })
  @ApiQuery({ name: 'page', required: false, description: 'Page number (default: 1)' })
  @ApiQuery({ name: 'limit', required: false, description: 'Items per page (default: 10, max: 100)' })
  getMovementHistory(
    @Param('productId') productId: string,
    @Query('warehouseId') warehouseId?: string,
    @Query('type') type?: MovementType,
    @Query('startDate') startDate?: string,
    @Query('endDate') endDate?: string,
    @Query('page') page?: string,
    @Query('limit') limit?: string,
  ) {
    return this.reportsService.getMovementHistory(productId, {
      warehouseId,
      type,
      startDate,
      endDate,
      page: page ? parseInt(page, 10) : undefined,
      limit: limit ? parseInt(limit, 10) : undefined,
    });
  }

  @Get('alerts')
  @ApiOperation({ summary: 'Productos cuyo stock en alguna bodega está por debajo del mínimo definido' })
  getStockAlerts() {
    return this.reportsService.getStockAlerts();
  }
}
