import { Injectable } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { IJwtPayload } from '../interfaces/jwt-payload.interface';

@Injectable()
export class JwtProvider {
  constructor(private readonly jwtService: JwtService) {}

  signAccessToken(payload: IJwtPayload): string {
    return this.jwtService.sign(payload);
  }

  verifyAccessToken(token: string): IJwtPayload {
    return this.jwtService.verify<IJwtPayload>(token);
  }
}
