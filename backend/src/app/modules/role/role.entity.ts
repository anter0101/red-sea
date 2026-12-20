import { BaseEntity } from 'src/core/utils/base.entity';
import { Column, Entity, Index, JoinTable, ManyToMany, OneToMany } from 'typeorm';
import { Permission } from '../permission/permission.entity';
import { User } from '../user/user.entity';

@Entity('roles')
@Index(['name'], { unique: true })
export class Role extends BaseEntity {
  @Column({ type: 'varchar', length: 100, nullable: false })
  name: string;

  @Column({ type: 'varchar', length: 255, nullable: true })
  description?: string;

  /** System roles are seeded, cannot be renamed or deleted. */
  @Column({ name: 'is_system', type: 'boolean', nullable: false, default: false })
  isSystem: boolean;

  @ManyToMany(() => Permission)
  @JoinTable({
    name: 'role_permissions',
    joinColumn: { name: 'role_id', referencedColumnName: 'id' },
    inverseJoinColumn: { name: 'permission_id', referencedColumnName: 'id' },
  })
  permissions?: Permission[];

  @OneToMany(() => User, (user) => user.roleRef)
  users?: User[];
}
