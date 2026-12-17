import { useCallback } from 'react';
import { Alert } from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import * as SecureStore from 'expo-secure-store';
import { useTranslation } from 'react-i18next';
import { getScannerType } from '@/helpers/scannerType';

const ANNOUNCED_STORAGE_KEY = 'scanner_setting_announcement_seen';

function wasAnnounced() {
    try {
        return SecureStore.getItem(ANNOUNCED_STORAGE_KEY) === 'yes';
    } catch {
        return true;
    }
}

function markAnnounced() {
    SecureStore.setItem(ANNOUNCED_STORAGE_KEY, 'yes');
}

// Tells each person once, when the screen it's used on is in focus, that a hardware scanner can be
// chosen in Settings. Skipped for anyone who has already chosen one.
export function useScannerSettingAnnouncement() {
    const { t } = useTranslation();

    useFocusEffect(useCallback(() => {
        if (wasAnnounced()) {
            return;
        }

        if (getScannerType() === 'hardware') {
            markAnnounced();
            return;
        }

        Alert.alert(t('mobile.scanner_setting_announcement_title'), t('mobile.scanner_setting_announcement_message'), [
            { text: t('mobile.not_now'), style: 'cancel', onPress: () => markAnnounced() },
            {
                text: t('mobile.open_settings'),
                onPress: () => {
                    markAnnounced();
                    router.push('/(authenticated)/(tabs)/(more)/settings', { withAnchor: true });
                },
            },
        ]);
    }, [t]));
}
