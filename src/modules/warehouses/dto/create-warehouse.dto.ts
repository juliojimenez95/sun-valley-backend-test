import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsBoolean, IsInt, IsNotEmpty, IsOptional, IsString, Min } from 'class-validator';

export class CreateWarehouseDto {
  @ApiProperty({ example: 'Bodega Central', description: 'Warehouse name' })
  @IsString()
  @IsNotEmpty()
  name: string;

  @ApiPropertyOptional({ example: 'Av. Principal 123', description: 'Physical location' })
  @IsString()
  @IsOptional()
  location?: string;

  @ApiProperty({ example: 1000, description: 'Maximum units the warehouse can hold' })
  @IsInt()
  @Min(1)
  maxCapacity: number;

  @ApiPropertyOptional({ example: true, description: 'Whether warehouse is active' })
  @IsBoolean()
  @IsOptional()
  isActive?: boolean;
}
