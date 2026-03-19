import { Body, Controller, Get, Param, Post, Query, Req, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { MovementsService } from './movements.service';
import { CreateMovementDto } from './dto/create-movement.dto';
import { FilterMovementDto } from './dto/filter-movement.dto';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { Roles } from '../../common/decorators/roles.decorator';
import { Role } from '@prisma/client';

@ApiTags('Movements')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Controller('movements')
export class MovementsController {
  constructor(private readonly movementsService: MovementsService) {}

  @Post()
  @Roles(Role.ADMIN, Role.OPERATOR)
  @ApiOperation({ summary: 'Register an inventory movement (INPUT or OUTPUT). OPERATORs restricted to their warehouse.' })
  create(@Body() dto: CreateMovementDto, @Req() req: any) {
    return this.movementsService.create(dto, req.user);
  }

  @Get('stock/:warehouseId')
  @Roles(Role.ADMIN, Role.OPERATOR)
  @ApiOperation({ summary: 'Get current stock of all products in a specific warehouse' })
  getWarehouseStock(@Param('warehouseId') warehouseId: string) {
    return this.movementsService.getWarehouseStock(warehouseId);
  }

  @Get('below-minimum')
  @Roles(Role.ADMIN, Role.OPERATOR)
  @ApiOperation({ summary: 'List all products with stock below their minimum threshold across all warehouses' })
  getBelowMinimum() {
    return this.movementsService.getBelowMinimumStock();
  }

  @Get('history/:productId')
  @Roles(Role.ADMIN, Role.OPERATOR)
  @ApiOperation({ summary: 'Get movement history for a product with optional filters and pagination' })
  getHistory(@Param('productId') productId: string, @Query() filters: FilterMovementDto) {
    return this.movementsService.getProductHistory(productId, filters);
  }
}
