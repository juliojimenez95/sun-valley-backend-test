import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsEnum, IsInt, IsNotEmpty, IsOptional, IsString, IsUUID, Min } from 'class-validator';
import { MovementType } from '@prisma/client';

export class CreateMovementDto {
  @ApiProperty({ enum: MovementType, example: MovementType.ENTRADA, description: 'Type of movement: ENTRADA or SALIDA' })
  @IsEnum(MovementType)
  type: MovementType;

  @ApiProperty({ example: 50, description: 'Quantity to move (must be greater than 0)' })
  @IsInt()
  @Min(1, { message: 'quantity must be greater than 0' })
  quantity: number;

  @ApiProperty({ example: 'uuid-of-product', description: 'Product UUID' })
  @IsUUID()
  productId: string;

  @ApiProperty({ example: 'uuid-of-warehouse', description: 'Warehouse UUID' })
  @IsUUID()
  warehouseId: string;

  @ApiPropertyOptional({ example: 'Received from supplier', description: 'Optional notes for this movement' })
  @IsString()
  @IsOptional()
  notes?: string;
}
