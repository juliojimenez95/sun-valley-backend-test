import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsBoolean, IsInt, IsOptional, IsString, Min } from 'class-validator';

export class UpdateWarehouseDto {
  @ApiPropertyOptional({ example: 'Bodega Norte' })
  @IsString()
  @IsOptional()
  name?: string;

  @ApiPropertyOptional({ example: 'Calle 10 Norte 456' })
  @IsString()
  @IsOptional()
  location?: string;

  @ApiPropertyOptional({ example: 2000 })
  @IsInt()
  @Min(1)
  @IsOptional()
  maxCapacity?: number;

  @ApiPropertyOptional({ example: false })
  @IsBoolean()
  @IsOptional()
  isActive?: boolean;
}
