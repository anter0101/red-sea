import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { IsNull, LessThanOrEqual, Not, Repository } from 'typeorm';
import { Driver } from '../driver/driver.entity';
import { UserAttachment } from '../user-attachment/user-attachment.entity';
import { User } from '../user/user.entity';
import { ExpiringDocumentDTO, ExpiringDocumentsDTO } from './dtos/expiring-documents.dto';
import { classifyExpiry, daysUntil, toDateOnly } from './expiry.util';

const DEFAULT_WINDOW_DAYS = 30;
const MS_PER_DAY = 24 * 60 * 60 * 1000;

function displayName(user: Pick<User, 'firstName' | 'lastName' | 'username' | 'email'>): string {
  const full = [user.firstName, user.lastName].filter(Boolean).join(' ');
  return full || user.username || user.email || '';
}

@Injectable()
export class ExpiringDocumentsService {
  constructor(
    @InjectRepository(User) private readonly users: Repository<User>,
    @InjectRepository(UserAttachment) private readonly attachments: Repository<UserAttachment>,
    @InjectRepository(Driver) private readonly drivers: Repository<Driver>,
  ) {}

  /**
   * People's documents that already expired or expire within `days`:
   * personal ID, uploaded documents (licence, insurance, ...) and driver licences.
   * Soft-deleted people are left out. Oldest expiry first.
   */
  async find(days = DEFAULT_WINDOW_DAYS, now: Date = new Date()): Promise<ExpiringDocumentsDTO> {
    const today = now.toISOString().slice(0, 10);
    const limit = new Date(now.getTime() + days * MS_PER_DAY).toISOString().slice(0, 10);

    const [idRows, attachmentRows, driverRows] = await Promise.all([
      this.users.find({
        where: {
          deletedAt: IsNull(),
          personalIdExpiryDate: LessThanOrEqual(limit as unknown as Date),
        },
      }),
      this.attachments.find({
        where: {
          documentExpiryDate: LessThanOrEqual(limit as unknown as Date),
          deletedAt: IsNull(),
          user: { deletedAt: IsNull() },
        },
        relations: ['user'],
      }),
      this.drivers.find({
        where: {
          licenseExpiryDate: LessThanOrEqual(limit as unknown as Date),
          deletedAt: IsNull(),
          user: { deletedAt: IsNull(), id: Not(IsNull()) },
        },
        relations: ['user'],
      }),
    ]);

    const candidates: Array<{ user: User; documentType: string; expiry?: string | Date | null }> = [
      ...idRows.map((user) => ({
        user,
        documentType: 'PERSONALID',
        expiry: user.personalIdExpiryDate,
      })),
      ...attachmentRows.map((row) => ({
        user: row.user,
        documentType: row.type,
        expiry: row.documentExpiryDate,
      })),
      ...driverRows.map((row) => ({
        user: row.user,
        documentType: 'DRIVER_LICENSE',
        expiry: row.licenseExpiryDate,
      })),
    ];

    const items: ExpiringDocumentDTO[] = [];
    for (const { user, documentType, expiry } of candidates) {
      if (!user || !expiry) continue;
      const expiryDate = toDateOnly(expiry);
      const daysLeft = daysUntil(expiryDate, today);
      const state = classifyExpiry(daysLeft, days);
      if (!state) continue;
      items.push({
        userId: user.id,
        name: displayName(user),
        email: user.email,
        role: user.role,
        documentType,
        expiryDate,
        daysLeft,
        state,
      });
    }
    items.sort((a, b) => a.daysLeft - b.daysLeft || a.userId - b.userId);

    return {
      items,
      expired: items.filter((i) => i.state === 'EXPIRED').length,
      soon: items.filter((i) => i.state === 'SOON').length,
      windowDays: days,
    };
  }
}
