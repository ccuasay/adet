import { Injectable, UnauthorizedException } from '@nestjs/common';
import { UsersService } from '../users/users.service';
import * as bcrypt from 'bcryptjs';
import { JwtService, JwtSignOptions } from '@nestjs/jwt';

interface JwtPayload {
  sub: number | string;
  username: string;
  role: string;
}

@Injectable()
export class AuthService {
  constructor(
    private readonly usersService: UsersService,
    private readonly jwtService: JwtService,
  ) {}

  async validateUser(username: string, pass: string) {
    const user = await this.usersService.findByUsername(username);
    if (!user) return null;

    const valid = await bcrypt.compare(pass, user.password);
    if (valid) {
      return { id: user.id, username: user.username, role: user.role };
    }
    return null;
  }

  async login(user: { id: number; username: string; role: string }) {
    const payload: JwtPayload = {
      sub: user.id,
      username: user.username,
      role: user.role,
    };

    // ✅ Explicitly define JwtSignOptions
    const accessOptions: JwtSignOptions = {
      secret: process.env.JWT_SECRET || 'default_secret',
      expiresIn: process.env.ACCESS_TOKEN_EXPIRES_IN || '1h' as any,
    };

    const refreshOptions: JwtSignOptions = {
      secret: process.env.JWT_REFRESH_TOKEN_SECRET || 'refresh_secret',
      expiresIn: process.env.REFRESH_TOKEN_EXPIRES_IN || '7d'as any,
    };

    // ✅ Properly typed sign() calls
    const accessToken = this.jwtService.sign(payload, accessOptions);
    const refreshToken = this.jwtService.sign(payload, refreshOptions);

    // ✅ Store refresh token in DB
    await this.usersService.setRefreshToken(user.id, refreshToken);

    return {
      accessToken,
      refreshToken,
    };
  }

  async logout(userId: number) {
    await this.usersService.setRefreshToken(userId, null);
    return { ok: true };
  }

  async refreshTokens(refreshToken: string) {
    try {
      const secret = (process.env.JWT_REFRESH_TOKEN_SECRET || 'refresh_secret') as string;

      // ✅ Verify token with correct type
      const decoded = this.jwtService.verify<JwtPayload>(refreshToken, { secret });

      // ✅ Find user by refresh token
      const found = await this.usersService.findByRefreshToken(refreshToken);
      if (!found) {
        throw new UnauthorizedException('Invalid refresh token (not found)');
      }

      const payload: JwtPayload = {
        sub: found.id,
        username: found.username,
        role: found.role,
      };

      // ✅ Define signing options again
      const accessOptions: JwtSignOptions = {
        secret: process.env.JWT_SECRET || 'default_secret',
        expiresIn: process.env.ACCESS_TOKEN_EXPIRES_IN || '1h' as any,
      };

      const refreshOptions: JwtSignOptions = {
        secret,
        expiresIn: process.env.REFRESH_TOKEN_EXPIRES_IN || '7d' as any,
      };

      // ✅ Regenerate tokens
      const accessToken = this.jwtService.sign(payload, accessOptions);
      const newRefresh = this.jwtService.sign(payload, refreshOptions);

      // ✅ Update refresh token in DB
      await this.usersService.setRefreshToken(found.id, newRefresh);

      return {
        accessToken,
        refreshToken: newRefresh,
      };
    } catch {
      throw new UnauthorizedException('Could not refresh tokens');
    }
  }
}
