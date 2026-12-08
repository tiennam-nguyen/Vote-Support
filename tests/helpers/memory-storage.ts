import type { StorageAdapter } from '../../src/storage/repository';
export function memoryStorage(initial?: unknown) {
  let value = initial;
  const writes: unknown[] = [];
  const adapter: StorageAdapter = {
    async get() {
      return structuredClone(value);
    },
    async set(next) {
      value = structuredClone(next);
      writes.push(structuredClone(next));
    },
  };
  return { adapter, writes };
}
