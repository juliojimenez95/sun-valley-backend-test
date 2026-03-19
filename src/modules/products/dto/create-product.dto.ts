import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsBoolean, IsInt, IsOptional, IsString, Matches, Min } from 'class-validator';

export class CreateProductDto {
  @ApiProperty({ example: 'PROD001', description: 'Unique product SKU (4-20 uppercase letters or digits)' })
  @IsString()
  @Matches(/^[A-Z0-9]{4,20}$/, { message: 'sku must be uppercase alphanumeric, 4-20 chars' })
  sku: string;

  @ApiProperty({ example: 'Industrial Gloves', description: 'Product name' })
  @IsString()
  name: string;

  @ApiPropertyOptional({ example: 'Heavy-duty protection gloves', description: 'Product description' })
  @IsString()
  @IsOptional()
  description?: string;

  @ApiProperty({ example: 'unidad', description: 'Unit of measure (e.g., unidad, kg, litro)' })
  @IsString()
  unit: string;

  @ApiPropertyOptional({ example: 10, description: 'Minimum stock alert threshold' })
  @IsInt()
  @Min(0)
  @IsOptional()
  minStock?: number;
}
