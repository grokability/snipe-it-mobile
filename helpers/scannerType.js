import * as SecureStore from 'expo-secure-store';

const SCANNER_TYPE_STORAGE_KEY = 'scanner_type';

// 'camera' or 'hardware'. Read synchronously so the scanner sheet opens with the right panel.
export function getScannerType() {
    try {
        return SecureStore.getItem(SCANNER_TYPE_STORAGE_KEY) === 'hardware' ? 'hardware' : 'camera';
    } catch {
        return 'camera';
    }
}

export function setScannerType(scannerType) {
    SecureStore.setItem(SCANNER_TYPE_STORAGE_KEY, scannerType);
}
