import { Injectable, UnauthorizedException, ConflictException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { PrismaService } from '../../database/prisma.service';
import { RegisterDto } from './dto/register.dto';
import { LoginDto } from './dto/login.dto';
import * as bcrypt from 'bcrypt';
import { Role } from '@prisma/client';
import { ConfigService } from '@nestjs/config';

@Injectable()
export class AuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly jwtService: JwtService,
    private readonly configService: ConfigService,
  ) {}

  async register(registerDto: RegisterDto, role: Role = Role.OPERATOR) {
    const existingUser = await this.prisma.user.findUnique({
      where: { email: registerDto.email }
    });

    if (existingUser) {
      throw new ConflictException('Email is already registered');
    }

    const hashedPassword = await bcrypt.hash(registerDto.password, 10);

    const user = await this.prisma.user.create({
      data: {
        name: registerDto.name,
        email: registerDto.email,
        password: hashedPassword,
        role,
      },
    });

    const { password: _, ...result } = user;
    return result;
  }

  async login(loginDto: LoginDto) {
    const user = await this.prisma.user.findUnique({
      where: { email: loginDto.email }
    });

    if (!user) {
      throw new UnauthorizedException('Invalid credentials');
    }

    const isPasswordValid = await bcrypt.compare(loginDto.password, user.password);

    if (!isPasswordValid) {
      throw new UnauthorizedException('Invalid credentials');
    }

    const payload = { email: user.email, sub: user.id, role: user.role };
    const { password: _, ...userInfo } = user;

    return {
      accessToken: this.jwtService.sign(payload, { 
        secret: this.configService.get<string>('JWT_ACCESS_SECRET'), 
        expiresIn: '15m' 
      }),
      refreshToken: this.jwtService.sign(payload, { 
        secret: this.configService.get<string>('JWT_REFRESH_SECRET'), 
        expiresIn: '7d' 
      }),
      user: userInfo,
    };
  }

  async refresh(refreshToken: string) {
    try {
      const payload = this.jwtService.verify(refreshToken, {
        secret: this.configService.get<string>('JWT_REFRESH_SECRET'),
      });
      
      const newPayload = { email: payload.email, sub: payload.sub, role: payload.role };
      
      return {
        accessToken: this.jwtService.sign(newPayload, { 
          secret: this.configService.get<string>('JWT_ACCESS_SECRET'), 
          expiresIn: '15m' 
        }),
        refreshToken: this.jwtService.sign(newPayload, { 
          secret: this.configService.get<string>('JWT_REFRESH_SECRET'), 
          expiresIn: '7d' 
        }),
      };
    } catch (e) {
      throw new UnauthorizedException('Invalid or expired refresh token');
    }
  }
}
