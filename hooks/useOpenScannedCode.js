import { useCallback } from 'react';
import { Alert, Platform } from 'react-native';
import { router } from 'expo-router';
import { useQueryClient } from '@tanstack/react-query';
import * as SecureStore from 'expo-secure-store';
import { useTranslation } from 'react-i18next';
import { resolveScannedAsset, scannedItemHref, scannedItemQueryOptions } from '@/helpers/scannerUtils';
import { assetKeys, scanKeys } from '@/helpers/queryKeys';

// On iOS a scanned item, or audit confirm in audit mode, opens inside the sheet, on top of the scanner. Android's formSheet can't
// hold a nested stack (react-native-screens 4.30), so there the sheet closes and the item opens
// in its tab.
const OPENS_ITEMS_IN_SHEET = Platform.OS === 'ios';

// Looks up a scanned code ({ data, symbology }) and opens what it points at, or says why it can't.
// scanQueryOptions is the same lookup as a query, for screens that label codes before they're opened.
// openScannedCode resolves to true when it navigated. onSearchAssets runs before the not-found
// alert's "Search Assets" button leaves the scanner.
export function useOpenScannedCode({ isAuditMode, onSearchAssets }) {
    const { t } = useTranslation();
    const queryClient = useQueryClient();

    // Resolves a code, and fills the cache the found asset's (and its deleted matches') or item's
    // detail screen reads, so opening it after a scan needs no second request. storedDomain decides
    // whether a scanned URL belongs to this Snipe-IT instance.
    const scanQueryOptions = useCallback((scannedCode, storedDomain) => ({
        queryKey: scanKeys.resolution(scannedCode.symbology, scannedCode.data),
        queryFn: async () => {
            const scanResolution = await resolveScannedAsset(scannedCode.data, scannedCode.symbology, storedDomain);

            if (scanResolution.outcome === 'found') {
                [scanResolution.asset, ...scanResolution.deletedMatches].forEach((asset) => {
                    queryClient.setQueryData(assetKeys.detail(String(asset.id)), asset);
                });
            }

            const itemQuery = scannedItemQueryOptions(scanResolution);
            // Without the view permission the item goes unnamed; the scan itself still resolved
            const item = itemQuery ? await queryClient.fetchQuery(itemQuery).catch(() => null) : null;

            return { ...scanResolution, item };
        },
    }), [queryClient]);

    // Several matches that are all deleted are searched for among deleted assets, since the asset
    // list otherwise leaves them out
    const searchAssetsFor = useCallback((value, onlyDeleted) => {
        const statusParam = onlyDeleted ? '&status=Deleted' : '';

        onSearchAssets?.();
        router.replace(`/(authenticated)/(tabs)/(assets)?search=${encodeURIComponent(value)}${statusParam}`);
    }, [onSearchAssets]);

    // Says why a scan didn't open anything. Outside audit mode, a tag or plain value that found
    // nothing or several assets can be searched for in the asset list, whose search also matches
    // model, manufacturer, location and serial.
    const alertScanNotOpened = useCallback((scanResolution, scannedData) => {
        const { outcome, asset, kind, value, matchedBy, onlyDeleted } = scanResolution;
        const okButton = [{ text: t('mobile.ok') }];
        const canSearchAssets = !isAuditMode && (kind === 'assetTag' || kind === 'ambiguous');
        const searchButtons = canSearchAssets
            ? [
                { text: t('general.cancel'), style: 'cancel' },
                { text: t('mobile.scan_search_assets'), onPress: () => searchAssetsFor(value, onlyDeleted) },
            ]
            : okButton;

        if (outcome === 'found' && asset.deleted_at) {
            Alert.alert(t('admin.hardware.general.deleted'), undefined, okButton);
            return;
        }

        if (outcome === 'notAsset' && (kind === 'accessoryId' || kind === 'consumableId')) {
            Alert.alert(t('mobile.scan_audit_assets_only'), undefined, okButton);
            return;
        }

        if (outcome === 'notAsset') {
            Alert.alert(t('mobile.scan_not_an_asset'), undefined, okButton);
            return;
        }

        if (outcome === 'multiple') {
            const multipleKey = matchedBy === 'serial' ? 'mobile.scan_multiple_serial' : 'mobile.scan_multiple_tag';
            Alert.alert(t(multipleKey, { value }), undefined, searchButtons);
            return;
        }

        // The scanned value is the title, so people can see what the app read. Android cuts titles
        // off after two lines, too short for the not-found string.
        Alert.alert(
            scannedData,
            t('general.generic_model_not_found', { model: t('general.asset') }),
            searchButtons
        );
    }, [t, isAuditMode, searchAssetsFor]);

    // Reuses a lookup already started for the same code: cached if it landed, awaited if it's
    // still in flight
    const openScannedCode = useCallback(async (scannedCode) => {
        let scanResolution;

        try {
            const storedDomain = await SecureStore.getItemAsync('domain');
            scanResolution = await queryClient.fetchQuery(scanQueryOptions(scannedCode, storedDomain));
        } catch {
            return false;
        }

        if (scanResolution.outcome === 'otherInstance') {
            Alert.alert(
                t('mobile.scan_domain_mismatch_title'),
                t('mobile.scan_domain_mismatch_message'),
                [{ text: t('mobile.ok') }]
            );
            return false;
        }

        const href = scannedItemHref(scanResolution, isAuditMode, OPENS_ITEMS_IN_SHEET);

        if (!href) {
            alertScanNotOpened(scanResolution, scannedCode.data);
            return false;
        }

        if (OPENS_ITEMS_IN_SHEET) {
            router.push(href);
            return true;
        }

        if (isAuditMode) {
            router.replace(href);
            return true;
        }

        setTimeout(async () => {
            await router.replace(href, { withAnchor: true });
        }, 300);

        return true;
    }, [t, queryClient, isAuditMode, scanQueryOptions, alertScanNotOpened]);

    return { scanQueryOptions, openScannedCode };
}
