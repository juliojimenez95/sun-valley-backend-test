import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsInt, IsOptional, IsString, Matches, Min } from 'class-validator';

export class UpdateProductDto {
  @ApiPropertyOptional({ example: 'PROD001' })
  @IsString()
  @IsOptional()
  @Matches(/^[A-Z0-9]{4,20}$/, { message: 'sku must be uppercase alphanumeric, 4-20 chars' })
  sku?: string;

  @ApiPropertyOptional({ example: 'Industrial Gloves Updated' })
  @IsString()
  @IsOptional()
  name?: string;

  @ApiPropertyOptional({ example: 'Updated description' })
  @IsString()
  @IsOptional()
  description?: string;

  @ApiPropertyOptional({ example: 'kg' })
  @IsString()
  @IsOptional()
  unit?: string;

  @ApiPropertyOptional({ example: 5 })
  @IsInt()
  @Min(0)
  @IsOptional()
  minStock?: number;
}
