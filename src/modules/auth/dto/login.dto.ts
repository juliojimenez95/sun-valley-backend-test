import { ApiProperty } from '@nestjs/swagger';
import { IsEmail, IsString, MinLength } from 'class-validator';

export class LoginDto {
  @ApiProperty({ example: 'admin@sunvalley.com', description: 'User login email address' })
  @IsEmail()
  email: string;

  @ApiProperty({ example: 'admin123', description: 'User login password', minLength: 6 })
  @IsString()
  @MinLength(6)
  password: string;
}
