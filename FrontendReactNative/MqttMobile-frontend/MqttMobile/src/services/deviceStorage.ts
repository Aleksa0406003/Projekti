import AsyncStorage from '@react-native-async-storage/async-storage';

export interface SavedDevice {
  username: string;
  password: string;
  label: string;   // naziv koji vrati backend (npr. "Dnevna soba")
  token: string;   // JWT token
  addedAt: string;
}

const DEVICES_KEY = 'saved_devices';

export const deviceStorage = {
  // Dohvati sve sačuvane uredjaje
  getAll: async (): Promise<SavedDevice[]> => {
    const raw = await AsyncStorage.getItem(DEVICES_KEY);
    return raw ? JSON.parse(raw) : [];
  },

  // Dodaj ili ažuriraj uredjaj
  save: async (device: SavedDevice): Promise<void> => {
    const devices = await deviceStorage.getAll();
    const existing = devices.findIndex(d => d.username === device.username);
    if (existing >= 0) {
      devices[existing] = device; // ažuriraj ako već postoji
    } else {
      devices.push(device);
    }
    await AsyncStorage.setItem(DEVICES_KEY, JSON.stringify(devices));
  },

  // Ukloni uredjaj
  remove: async (username: string): Promise<void> => {
    const devices = await deviceStorage.getAll();
    const filtered = devices.filter(d => d.username !== username);
    await AsyncStorage.setItem(DEVICES_KEY, JSON.stringify(filtered));
  },
};
