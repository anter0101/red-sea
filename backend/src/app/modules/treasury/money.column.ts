/** numeric(12,2) read back as a number. */
export const moneyColumn = {
  type: 'decimal' as const,
  precision: 12,
  scale: 2,
  transformer: { to: (value: number) => value, from: (value: string) => Number(value) },
};
