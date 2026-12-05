import * as SecureStore from 'expo-secure-store';

const KEY = 'warnice.session';

export const sessionStorage = {
  read: () => SecureStore.getItemAsync(KEY),
  write: (value: string | null) =>
    value ? SecureStore.setItemAsync(KEY, value) : SecureStore.deleteItemAsync(KEY),
};

// Read synchronously: the colours are needed before the first style is built.
export const themeStorage = {
  read: () => SecureStore.getItem('warnice.theme'),
  write: (value: string) => SecureStore.setItem('warnice.theme', value),
};
