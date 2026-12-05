const KEY = 'warnice.session';

// Browsers have no secure store; the demo token lives in localStorage on web.
export const sessionStorage = {
  read: async () => globalThis.localStorage?.getItem(KEY) ?? null,
  write: async (value: string | null) => {
    if (value) globalThis.localStorage?.setItem(KEY, value);
    else globalThis.localStorage?.removeItem(KEY);
  },
};

export const themeStorage = {
  read: () => globalThis.localStorage?.getItem('warnice.theme') ?? null,
  write: (value: string) => globalThis.localStorage?.setItem('warnice.theme', value),
};
