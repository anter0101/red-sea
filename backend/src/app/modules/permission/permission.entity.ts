import { BaseEntity } from 'src/core/utils/base.entity';
import { Column, Entity, Index } from 'typeorm';

/** One row per module and action. Seeded by migration, never edited through the API. */
@Entity('permissions')
@Index(['key'], { unique: true })
export class Permission extends BaseEntity {
  /** `<module>:<action>`, for example `billing:create`. */
  @Column({ type: 'varchar', length: 100, nullable: false })
  key: string;

  @Column({ type: 'varchar', length: 50, nullable: false })
  module: string;

  @Column({ type: 'varchar', length: 20, nullable: false })
  action: string;

  @Column({ name: 'sort_order', type: 'int', nullable: false, default: 0 })
  sortOrder: number;
}
