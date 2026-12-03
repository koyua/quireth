/**
 * A minimal in-memory IndexedDB for tests. Node ships none and the project
 * installs no fake, so the store runs against this instead of a mock of itself.
 */

type Listener = (event: Record<string, unknown>) => void;

class FakeEventTarget {
  private readonly listeners = new Map<string, Set<Listener>>();
  addEventListener(type: string, listener: Listener): void {
    const set = this.listeners.get(type) ?? new Set<Listener>();
    set.add(listener);
    this.listeners.set(type, set);
  }
  removeEventListener(type: string, listener: Listener): void {
    this.listeners.get(type)?.delete(listener);
  }
  protected emit(type: string, extra: Record<string, unknown> = {}): void {
    for (const listener of [...(this.listeners.get(type) ?? [])]) {
      listener({ target: this, ...extra });
    }
  }
}

class FakeRequest extends FakeEventTarget {
  result: unknown = undefined;
  error: unknown = null;
  succeed(result: unknown): void {
    this.result = result;
    this.emit("success");
  }
  fail(error: unknown): void {
    this.error = error;
    this.emit("error");
  }
  upgraded(oldVersion: number, newVersion: number): void {
    this.emit("upgradeneeded", { oldVersion, newVersion });
  }
}

type StoreData = {
  keyPath: string;
  rows: Map<string, unknown>;
  indexes: Map<string, string>;
};

class FakeTransaction extends FakeEventTarget {
  private pending = 0;
  private finished = false;
  constructor(
    private readonly database: FakeDatabase,
    readonly objectStoreNames: string[],
  ) {
    super();
    this.scheduleCommit();
  }
  objectStore(name: string): FakeObjectStore {
    if (!this.objectStoreNames.includes(name)) {
      throw new Error(`No object store named "${name}" in this transaction.`);
    }
    return this.database.store(name, this);
  }
  run<T>(work: () => T): FakeRequest {
    if (this.finished) throw new Error("TransactionInactiveError");
    const request = new FakeRequest();
    this.pending += 1;
    queueMicrotask(() => {
      try {
        request.succeed(structuredClone(work()));
      } catch (error) {
        request.fail(error);
      }
      this.pending -= 1;
      this.scheduleCommit();
    });
    return request;
  }
  /** A transaction auto-commits once a turn passes with no pending request. */
  private scheduleCommit(): void {
    setTimeout(() => {
      if (this.finished || this.pending > 0) return;
      this.finished = true;
      this.emit("complete");
    }, 0);
  }
}

class FakeObjectStore {
  constructor(
    private readonly data: StoreData,
    private readonly transaction: FakeTransaction | null,
  ) {}
  get keyPath(): string {
    return this.data.keyPath;
  }
  createIndex(name: string, keyPath: string): void {
    this.data.indexes.set(name, keyPath);
  }
  index(name: string): FakeIndex {
    const keyPath = this.data.indexes.get(name);
    if (!keyPath) throw new Error(`No index named "${name}".`);
    return new FakeIndex(keyPath, this.data, this.transaction);
  }
  get(key: unknown): FakeRequest {
    return this.run(() => this.data.rows.get(String(key)));
  }
  delete(key: unknown): FakeRequest {
    return this.run(() => this.data.rows.delete(String(key)));
  }
  getAll(): FakeRequest {
    return this.run(() => [...this.data.rows.values()]);
  }
  put(value: unknown): FakeRequest {
    return this.run(() => {
      this.data.rows.set(this.keyOf(value), structuredClone(value));
    });
  }
  add(value: unknown): FakeRequest {
    return this.run(() => {
      const key = this.keyOf(value);
      if (this.data.rows.has(key)) {
        throw new DOMException(`Key "${key}" exists.`, "ConstraintError");
      }
      this.data.rows.set(key, structuredClone(value));
    });
  }
  clear(): FakeRequest {
    return this.run(() => {
      this.data.rows.clear();
    });
  }
  private keyOf(value: unknown): string {
    const key = (value as Record<string, unknown> | null)?.[this.data.keyPath];
    if (typeof key !== "string" || key.length === 0) {
      throw new Error(`Value has no key at "${this.data.keyPath}".`);
    }
    return key;
  }
  private run<T>(work: () => T): FakeRequest {
    if (!this.transaction) throw new Error("No transaction for this store.");
    return this.transaction.run(work);
  }
}

class FakeIndex {
  constructor(
    private readonly keyPath: string,
    private readonly data: StoreData,
    private readonly transaction: FakeTransaction | null,
  ) {}
  getAll(query?: unknown): FakeRequest {
    return this.run(() => {
      const rows = [...this.data.rows.values()];
      if (query === undefined) return rows;
      return rows.filter(
        (value) => (value as Record<string, unknown>)[this.keyPath] === query,
      );
    });
  }
  private run<T>(work: () => T): FakeRequest {
    if (!this.transaction) throw new Error("No transaction for this index.");
    return this.transaction.run(work);
  }
}

class FakeNameList extends Array<string> {
  contains(name: string): boolean {
    return this.includes(name);
  }
}

class FakeDatabase extends FakeEventTarget {
  version = 0;
  private readonly data = new Map<string, StoreData>();
  constructor(readonly name: string) {
    super();
  }
  get objectStoreNames(): FakeNameList {
    const names = new FakeNameList();
    for (const name of this.data.keys()) names.push(name);
    return names;
  }
  createObjectStore(
    name: string,
    options: { keyPath: string },
  ): FakeObjectStore {
    if (this.data.has(name)) {
      throw new DOMException(`Store "${name}" exists.`, "ConstraintError");
    }
    const data: StoreData = {
      keyPath: options.keyPath,
      rows: new Map(),
      indexes: new Map(),
    };
    this.data.set(name, data);
    return new FakeObjectStore(data, null);
  }
  store(name: string, transaction: FakeTransaction): FakeObjectStore {
    const data = this.data.get(name);
    if (!data) throw new Error(`No object store named "${name}".`);
    return new FakeObjectStore(data, transaction);
  }
  transaction(names: string | string[]): FakeTransaction {
    const list = typeof names === "string" ? [names] : [...names];
    for (const name of list) {
      if (!this.data.has(name)) {
        throw new Error(`No object store named "${name}".`);
      }
    }
    return new FakeTransaction(this, list);
  }
}

export class FakeIndexedDb {
  private readonly databases = new Map<string, FakeDatabase>();

  open(name: string, version?: number): FakeRequest {
    const request = new FakeRequest();
    setTimeout(() => {
      let database = this.databases.get(name);
      if (!database) {
        database = new FakeDatabase(name);
        this.databases.set(name, database);
      }
      const oldVersion = database.version;
      const nextVersion = version ?? 1;
      request.result = database;
      if (nextVersion > oldVersion) {
        database.version = nextVersion;
        request.upgraded(oldVersion, nextVersion);
      }
      request.succeed(database);
    }, 0);
    return request;
  }
}

/** Install the fake as the globals `idb` probes for, before opening a store. */
export function installFakeIndexedDb(): FakeIndexedDb {
  const factory = new FakeIndexedDb();
  const globals = globalThis as unknown as Record<string, unknown>;
  globals.indexedDB = factory;
  globals.IDBRequest = FakeRequest;
  globals.IDBDatabase = FakeDatabase;
  globals.IDBTransaction = FakeTransaction;
  globals.IDBObjectStore = FakeObjectStore;
  globals.IDBIndex = FakeIndex;
  globals.IDBCursor = class FakeCursor {};
  return factory;
}
