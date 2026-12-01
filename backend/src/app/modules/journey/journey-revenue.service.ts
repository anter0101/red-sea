import { BadRequestException, Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { EntityManager, Repository } from 'typeorm';
import { DeliveryPrice } from '../delivery-price/delivery-price.entity';
import { Journey } from './journey.entity';
import { JourneyPolicy } from '../journey-goods/journey-policy.entity';
import { JourneyTransaction } from '../journey-transaction/journey-transaction.entity';
import { PricingSheetKind } from 'src/core/enums/pricing-sheet-kind';
import { OwnerShipType } from 'src/core/enums/ownerShip-types';
import { SalaryType } from 'src/core/enums/salary';
import { JourneyTransactionCategoryType, JourneyTransactionType } from 'src/core/enums/journey';
import { actualRevenueFrom, nolonFeesFrom, unitPriceFromSheet } from './journey-revenue.calculator';

@Injectable()
export class JourneyRevenueService {
  constructor(
    @InjectRepository(DeliveryPrice)
    private readonly deliveryPriceRepository: Repository<DeliveryPrice>,
    @InjectRepository(Journey)
    private readonly journeyRepository: Repository<Journey>,
    @InjectRepository(JourneyTransaction)
    private readonly transactionRepository: Repository<JourneyTransaction>,
  ) {}

  async applyFromPolicy(
    policy: JourneyPolicy,
    updater?: string,
    manager?: EntityManager,
  ): Promise<void> {
    const journeyRepo = manager ? manager.getRepository(Journey) : this.journeyRepository;

    const journeyId = policy.journey?.id;
    if (!journeyId) return;

    const areaId = policy.deliveryArea?.id;
    if (!areaId) return;

    const priceRepo = manager ? manager.getRepository(DeliveryPrice) : this.deliveryPriceRepository;

    const journey = await journeyRepo.findOne({
      where: { id: journeyId },
      relations: [
        'client',
        'car',
        'assistant',
        'assistant.salary',
        'driver',
        'driver.user',
        'driver.user.salary',
      ],
    });
    if (!journey?.client?.id) return;

    const date = policy.tripDate ?? policy.policyDate ?? new Date();
    const row = await this.resolveSheetRow(priceRepo, journey, areaId, date);
    if (!row) return;

    const kind = journey.client.pricingSheetKind ?? PricingSheetKind.ARISH;
    const unit = unitPriceFromSheet(row, kind);
    journey.actualRevenue = actualRevenueFrom(unit, policy.bookWeight) ?? undefined;
    journey.updatedAt = new Date();
    if (updater) journey.updatedBy = updater;
    await journeyRepo.save(journey);

    const ownerShip = journey.car?.ownerShip;
    const nolonAlreadyPostedAsFees =
      ownerShip === OwnerShipType.NOLON_CAR || ownerShip === OwnerShipType.CONTRACT_CAR;
    const nolonPerTon = Number(row.nolonPrice ?? 0);
    const tripNolon = nolonFeesFrom(nolonPerTon, policy.bookWeight) ?? 0;

    if (nolonAlreadyPostedAsFees && nolonPerTon > 0) {
      await this.upsertExpense(
        journeyId,
        JourneyTransactionCategoryType.NOLON_FEES,
        tripNolon,
        'نولون',
        updater,
        manager,
      );
    }

    await this.applySalarySchemeExpenses({
      journeyId,
      salary: journey.driver?.user?.salary,
      sheetNolon: tripNolon,
      nolonAlreadyPostedAsFees,
      role: 'driver',
      updater,
      manager,
    });

    if (journey.assistant) {
      await this.applySalarySchemeExpenses({
        journeyId,
        salary: journey.assistant.salary,
        sheetNolon: tripNolon,
        nolonAlreadyPostedAsFees,
        role: 'assistant',
        updater,
        manager,
      });
    }
  }

  /**
   * Rejects a policy that could not produce revenue: revenue is the client's sheet price for the
   * delivery area (on the trip date) times the book weight, so all of them must be there.
   * Uses the same price lookup as applyFromPolicy, so a policy that passes always gets revenue.
   */
  async assertPolicyCanEarnRevenue(
    journeyId: number,
    policy: {
      deliveryGovId?: number | null;
      deliveryAreaId?: number | null;
      bookWeight?: number | string | null;
      tripDate?: Date | string | null;
      policyDate?: Date | string | null;
    },
    manager?: EntityManager,
  ): Promise<void> {
    if (!policy.deliveryGovId) {
      throw new BadRequestException('محافظة التسليم مطلوبة');
    }
    if (!policy.deliveryAreaId) {
      throw new BadRequestException('منطقة التسليم مطلوبة');
    }
    if (!(Number(policy.bookWeight) > 0)) {
      throw new BadRequestException('الوزن الدفتري لازم يكون أكبر من صفر');
    }

    const journeyRepo = manager ? manager.getRepository(Journey) : this.journeyRepository;
    const priceRepo = manager ? manager.getRepository(DeliveryPrice) : this.deliveryPriceRepository;
    const journey = await journeyRepo.findOne({ where: { id: journeyId }, relations: ['client'] });
    if (!journey?.client?.id) {
      throw new BadRequestException('الرحلة ليس لها عميل');
    }

    const date = policy.tripDate || policy.policyDate || new Date();
    const row = await this.resolveSheetRow(priceRepo, journey, policy.deliveryAreaId, date);
    if (!row) {
      throw new BadRequestException(
        'العميل ليس له سعر لمنطقة التسليم دي في تاريخ الرحلة. ارفع أو عدّل شيت أسعار العميل.',
      );
    }
  }

  private async applySalarySchemeExpenses(args: {
    journeyId: number;
    salary:
      | {
          salaryType?: SalaryType | string | null;
          dailyWorkPrice?: number | string | null;
        }
      | null
      | undefined;
    sheetNolon: number;
    nolonAlreadyPostedAsFees: boolean;
    role: 'driver' | 'assistant';
    updater?: string;
    manager?: EntityManager;
  }): Promise<void> {
    const { journeyId, salary, sheetNolon, nolonAlreadyPostedAsFees, role, updater, manager } =
      args;
    if (!salary?.salaryType) return;

    const type = salary.salaryType as SalaryType;
    const dailyCat =
      role === 'driver'
        ? JourneyTransactionCategoryType.DRIVER_DAILY_WORK
        : JourneyTransactionCategoryType.ASSISTANT_DAILY_WORK;
    const commissionCat =
      role === 'driver'
        ? JourneyTransactionCategoryType.DRIVER_COMMISSION
        : JourneyTransactionCategoryType.ASSISTANT_COMMISSION;
    const dailyLabel = role === 'driver' ? 'يوم عمل السائق' : 'يوم عمل التابع';
    const commissionLabel = role === 'driver' ? 'عمولة/نولون الشيت' : 'عمولة/نولون الشيت (تابع)';

    const postDaily = type === SalaryType.MONTHLY || type === SalaryType.COMMISSION;
    const postSheetNolon =
      type === SalaryType.MONTHLY ||
      type === SalaryType.COMMISSION ||
      type === SalaryType.NOLON_PERCENT;

    if (postDaily) {
      const daily = Number(salary.dailyWorkPrice ?? 0);
      if (daily > 0) {
        await this.upsertExpense(journeyId, dailyCat, daily, dailyLabel, updater, manager);
      }
    }

    if (postSheetNolon && !nolonAlreadyPostedAsFees && sheetNolon > 0) {
      await this.upsertExpense(
        journeyId,
        commissionCat,
        sheetNolon,
        commissionLabel,
        updater,
        manager,
      );
    }
  }

  private async resolveSheetRow(
    priceRepo: Repository<DeliveryPrice>,
    journey: Journey,
    areaId: number,
    onDate: Date | string,
  ): Promise<DeliveryPrice | null> {
    const kind = journey.client?.pricingSheetKind ?? PricingSheetKind.ARISH;
    const dateStr =
      onDate instanceof Date ? onDate.toISOString().slice(0, 10) : String(onDate).slice(0, 10);

    const qb = priceRepo
      .createQueryBuilder('price')
      .leftJoinAndSelect('price.priceType', 'priceType')
      .where('price.client_id = :clientId', { clientId: journey.client.id })
      .andWhere('price.area_id = :areaId', { areaId })
      .andWhere(':onDate BETWEEN price.validFrom AND price.validTo', { onDate: dateStr })
      .orderBy('price.validFrom', 'DESC');

    if (kind === PricingSheetKind.ARISH && journey.packingType) {
      qb.andWhere('(priceType.name = :packingType OR priceType.id IS NULL)', {
        packingType: journey.packingType,
      });
    }

    return (await qb.getOne()) ?? null;
  }

  private async upsertExpense(
    journeyId: number,
    category: JourneyTransactionCategoryType,
    amount: number,
    description: string,
    updater?: string,
    manager?: EntityManager,
  ): Promise<void> {
    const repo = manager ? manager.getRepository(JourneyTransaction) : this.transactionRepository;
    let existing = await repo.findOne({
      where: { journey: { id: journeyId }, category },
    });
    if (!existing) {
      existing = repo.create({
        journey: { id: journeyId } as Journey,
        category,
        transactionType: JourneyTransactionType.EXPENSE,
      });
    }
    existing.amount = amount;
    existing.description = description;
    existing.transactionType = JourneyTransactionType.EXPENSE;
    const now = new Date();
    existing.updatedAt = now;
    existing.createdAt = existing.createdAt ?? now;
    if (updater) {
      existing.updatedBy = updater;
      existing.createdBy = existing.createdBy ?? updater;
    }
    await repo.save(existing);
  }
}
