/**
 * Needs a throwaway Postgres that already has the migrations applied,
 * reached through the DATABASE_* variables.
 */
import { Controller, Get, INestApplication, UseGuards, ValidationPipe } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { JwtModule, JwtService } from '@nestjs/jwt';
import { PassportModule } from '@nestjs/passport';
import { Test } from '@nestjs/testing';
import { TypeOrmModule } from '@nestjs/typeorm';
import request from 'supertest';
import * as path from 'path';
import { DataSource } from 'typeorm';
import { AuthService } from '../src/app/modules/auth/auth.service';
import { RoleModule } from '../src/app/modules/role/role.module';
import { User } from '../src/app/modules/user/user.entity';
import { UserRole } from '../src/core/enums/user-role';
import { AuthGuard } from '../src/core/security/guards/auth.guard';
import { PermissionsGuard } from '../src/core/security/guards/permissions.guard';
import { RequirePermission } from '../src/core/security/decorators/require-permission.decorator';
import { JwtStrategy } from '../src/core/security/passport.jwt.strategy';

const SECRET = 'role-permissions-e2e-secret';

@Controller('probe')
@UseGuards(AuthGuard, PermissionsGuard)
class ProbeController {
  @Get('billing-create')
  @RequirePermission('billing', 'create')
  billingCreate(): { ok: true } {
    return { ok: true };
  }

  @Get('cars-view')
  @RequirePermission('cars', 'view')
  carsView(): { ok: true } {
    return { ok: true };
  }
}

describe('roles and permissions against Postgres (e2e)', () => {
  let app: INestApplication;
  let dataSource: DataSource;
  let jwt: JwtService;
  const created = { userIds: [] as number[], roleIds: [] as number[] };
  const suffix = Date.now();

  let adminId: number;
  let plainUserId: number;

  const as = (id: number, role: UserRole) =>
    `Bearer ${jwt.sign({ id, username: `e2e-${id}`, role })}`;

  beforeAll(async () => {
    process.env.APP_SECRET_KEY = SECRET;
    const moduleRef = await Test.createTestingModule({
      imports: [
        ConfigModule.forRoot({
          isGlobal: true,
          ignoreEnvFile: true,
          load: [() => ({ APP_SECRET_KEY: SECRET })],
        }),
        TypeOrmModule.forRoot({
          type: 'postgres',
          host: process.env.DATABASE_HOST,
          port: Number(process.env.DATABASE_PORT),
          username: process.env.DATABASE_USER,
          password: process.env.DATABASE_PASSWORD,
          database: process.env.DATABASE_NAME,
          entities: [path.join(__dirname, '..', 'src', '**', '*.entity.ts')],
        }),
        PassportModule.register({ defaultStrategy: 'jwt' }),
        JwtModule.register({ secret: SECRET, signOptions: { expiresIn: '1h' } }),
        RoleModule,
      ],
      controllers: [ProbeController],
      providers: [
        JwtStrategy,
        AuthGuard,
        PermissionsGuard,
        {
          provide: AuthService,
          useFactory: (ds: DataSource) => ({
            validateUser: (payload: { id: number }) =>
              ds.getRepository(User).findOne({ where: { id: payload.id } }),
          }),
          inject: [DataSource],
        },
      ],
    }).compile();

    app = moduleRef.createNestApplication();
    app.useGlobalPipes(new ValidationPipe({ whitelist: true, transform: true }));
    await app.init();
    dataSource = moduleRef.get(DataSource);
    jwt = moduleRef.get(JwtService);

    const users = dataSource.getRepository(User);
    const admin = await users.save({ username: `e2e-admin-${suffix}`, role: UserRole.ADMIN });
    const plain = await users.save({ username: `e2e-plain-${suffix}`, role: UserRole.USER });
    adminId = admin.id;
    plainUserId = plain.id;
    created.userIds.push(adminId, plainUserId);
  });

  afterAll(async () => {
    const users = dataSource.getRepository(User);
    if (created.userIds.length) await users.delete(created.userIds);
    if (created.roleIds.length)
      await dataSource.query(`DELETE FROM roles WHERE id = ANY($1)`, [created.roleIds]);
    await app.close();
  });

  it('lists the 15 modules with four permissions each', async () => {
    const admin = as(adminId, UserRole.ADMIN);
    const res = await request(app.getHttpServer())
      .get('/api/permissions')
      .set('Authorization', admin)
      .expect(200);
    expect(res.body).toHaveLength(15);
    expect(res.body[0].permissions.map((p: { action: string }) => p.action)).toEqual([
      'view',
      'create',
      'edit',
      'delete',
    ]);
  });

  it('refuses a non-admin on the roles API', async () => {
    await request(app.getHttpServer())
      .get('/api/roles')
      .set('Authorization', as(plainUserId, UserRole.USER))
      .expect(403);
  });

  it('applies a role to a user, and applies a role edit at once', async () => {
    const admin = as(adminId, UserRole.ADMIN);
    const server = app.getHttpServer();

    const role = await request(server)
      .post('/api/roles')
      .set('Authorization', admin)
      .send({ name: `Accountant ${suffix}`, permissions: ['billing:create'] })
      .expect(201);
    created.roleIds.push(role.body.id);
    // create implies view
    expect(role.body.permissions).toEqual(['billing:create', 'billing:view']);

    const user = await dataSource.getRepository(User).save({
      username: `e2e-${suffix}`,
      role: UserRole.USER,
      roleId: role.body.id,
    });
    created.userIds.push(user.id);
    const token = as(user.id, UserRole.USER);

    await request(server).get('/probe/billing-create').set('Authorization', token).expect(200);
    await request(server).get('/probe/cars-view').set('Authorization', token).expect(403);

    await request(server)
      .put(`/api/roles/${role.body.id}`)
      .set('Authorization', admin)
      .send({ permissions: ['cars:view'] })
      .expect(200);

    await request(server).get('/probe/billing-create').set('Authorization', token).expect(403);
    await request(server).get('/probe/cars-view').set('Authorization', token).expect(200);
  });

  it('keeps a role that still has users', async () => {
    const admin = as(adminId, UserRole.ADMIN);
    const roleId = created.roleIds[0];
    await request(app.getHttpServer())
      .delete(`/api/roles/${roleId}`)
      .set('Authorization', admin)
      .expect(400);
  });

  it('protects system roles', async () => {
    const admin = as(adminId, UserRole.ADMIN);
    const server = app.getHttpServer();
    const roles = await request(server).get('/api/roles').set('Authorization', admin).expect(200);
    const adminRole = roles.body.find((r: { name: string }) => r.name === 'ADMIN');
    const userRole = roles.body.find((r: { name: string }) => r.name === 'USER');

    await request(server)
      .put(`/api/roles/${adminRole.id}`)
      .set('Authorization', admin)
      .send({ permissions: [] })
      .expect(400);
    await request(server)
      .delete(`/api/roles/${userRole.id}`)
      .set('Authorization', admin)
      .expect(400);
  });

  it('rejects an unknown permission key', async () => {
    await request(app.getHttpServer())
      .post('/api/roles')
      .set('Authorization', as(adminId, UserRole.ADMIN))
      .send({ name: `Bad ${suffix}`, permissions: ['billing:approve'] })
      .expect(400);
  });
});
