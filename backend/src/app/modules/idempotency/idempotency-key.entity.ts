import { Column, CreateDateColumn, Entity, Index, PrimaryGeneratedColumn } from 'typeorm';

export enum IdempotencyKeyStatus {
  IN_PROGRESS = 'IN_PROGRESS',
  COMPLETED = 'COMPLETED',
}

/** One row per (user, Idempotency-Key): the first response is stored and replayed for retries. */
@Entity('idempotency_keys')
@Index('idx_idempotency_keys_user_key', ['userId', 'key'], { unique: true })
export class IdempotencyKey {
  @PrimaryGeneratedColumn()
  id!: number;

  @Column({ name: 'key', type: 'varchar', length: 100 })
  key!: string;

  @Column({ name: 'user_id', type: 'int' })
  userId!: number;

  @Column({ name: 'method', type: 'varchar', length: 10 })
  method!: string;

  @Column({ name: 'path', type: 'varchar', length: 500 })
  path!: string;

  @Column({ name: 'request_hash', type: 'varchar', length: 64 })
  requestHash!: string;

  @Column({ name: 'status', type: 'varchar', length: 20 })
  status!: IdempotencyKeyStatus;

  @Column({ name: 'response_status', type: 'int', nullable: true })
  responseStatus?: number | null;

  @Column({ name: 'response_body', type: 'jsonb', nullable: true })
  responseBody?: unknown;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt!: Date;
}
