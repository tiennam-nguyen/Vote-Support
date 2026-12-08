import type { ExtensionState } from '../campaign/types';
import { defaults, migrate } from './migrations';
export interface StorageAdapter { get(): Promise<unknown>; set(state: ExtensionState): Promise<void>; }
export class StateRepository {
  private pending: Promise<unknown> = Promise.resolve();
  constructor(private readonly storage: StorageAdapter) {}
  async load(): Promise<ExtensionState> {
    await this.pending;
    return migrate(await this.storage.get());
  }
  update(mutator: (state: ExtensionState)=>void): Promise<ExtensionState> {
    const operation=this.pending.then(async()=>{
      const state=migrate(await this.storage.get());
      mutator(state);
      await this.storage.set(state);
      return structuredClone(state);
    });
    this.pending=operation.catch(()=>{});
    return operation;
  }
  reset(): Promise<ExtensionState> {
    return this.update(s=>{Object.assign(s,defaults());});
  }
}