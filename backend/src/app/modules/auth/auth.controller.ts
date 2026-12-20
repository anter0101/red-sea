import { Body, Controller, Get, Logger, Post, Res, UseGuards } from '@nestjs/common';
import { ApiBearerAuth } from '@nestjs/swagger';
import { AuthGuard, AuthUser } from 'src/core/security';
import { RoleService } from '../role/role.service';
import type { User } from '../user/user.entity';
import type { Response } from 'express';
import { AuthService } from './auth.service';
import { AuthLoginDTO } from './dto/auth-login.dto';
import { UserService } from '../user/user.service';

@Controller('api/auth')
export class AuthController {
  logger = new Logger('AuthController');

  constructor(
    private readonly authService: AuthService,
    private readonly userService: UserService,
    private readonly roleService: RoleService,
  ) {}

  @Post('/login')
  async authorize(@Body() userDTO: AuthLoginDTO, @Res() res: Response): Promise<void> {
    const jwt = await this.authService.login(userDTO);
    const user = await this.userService.findByFields({
      where: {
        email: userDTO.email,
      },
    });
    res.json({
      user,
      token: jwt.access_token,
      permissions: user ? await this.roleService.permissionKeysForUser(user) : [],
    });
  }

  /** Fresh permissions for the signed-in user, so a changed role applies without a new login. */
  @Get('/me')
  @ApiBearerAuth()
  @UseGuards(AuthGuard)
  async me(@AuthUser() user: User): Promise<{ user: User; permissions: string[] }> {
    return { user, permissions: await this.roleService.permissionKeysForUser(user) };
  }
}
