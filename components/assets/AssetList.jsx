import { View, Text, StyleSheet, ActivityIndicator, RefreshControl, Pressable, Platform, ScrollView } from 'react-native';
import { Image } from 'expo-image';
import { useState, useCallback, useMemo, useLayoutEffect, useRef, useEffect } from "react";
import debounce from 'lodash/debounce';
import { useInfiniteQuery, keepPreviousData } from '@tanstack/react-query';
import { makeRequest } from "@/helpers/axiosConfig";
import { assetKeys } from "@/helpers/queryKeys";
import { useRefreshOnFocus } from "@/hooks/useRefreshOnFocus";
import {SafeAreaProvider, useSafeAreaInsets} from "react-native-safe-area-context";
import { router, Stack, useLocalSearchParams, useNavigation } from "expo-router";
import { useColors } from "@/hooks/useThemeColors";
import { Spacing, BorderRadius, Typography, FontWeight } from "@/constants/sizes";
import { decode } from "html-entities";
import { FlashList } from "@shopify/flash-list";
import { useTranslation } from "react-i18next";
import { Ionicons } from '@expo/vector-icons';
import EmptyState from "@/components/ui/EmptyState";
import FilterChip from "@/components/ui/FilterChip";
import AssetFilterBottomSheet from "@/components/bottomSheets/AssetFilterBottomSheet";
import {AssetListSkeleton} from "@/components/ui/Skeleton";
import {usePermission, useRedirectIfDenied} from "@/permissions/PermissionContext";
import {PERMISSIONS} from "@/permissions/PermissionKeys";
import { useIoniconImageSource } from "@/hooks/useIoniconImageSource";

const EMPTY_FILTERS = {
    status: null,
    category: null,
    manufacturer: null,
    supplier: null,
    location: null,
    company: null,
    model: null,
    // Not in the filter sheet: set from a scan whose matches are all deleted, shown as a chip
    deleted: null,
};

const PAGE_SIZE = 25;

const ASSET_SORT_OPTIONS = [
    { sort: 'created_at', label: 'general.created_at' },
    { sort: 'asset_tag', label: 'general.asset_tag' },
    { sort: 'name', label: 'general.name' },
    { sort: 'model', label: 'general.model' },
    { sort: 'serial', label: 'general.serial' },
];

const buildQuery = ({ offset = 0, search = '', filters = EMPTY_FILTERS, assignedUserId = null, sort, order }) => {
    let query = `limit=${PAGE_SIZE}&offset=${offset}&sort=${sort}&order=${order}`;
    if (search) query += `&search=${encodeURIComponent(search)}`;
    if (filters.status) query += `&status_id=${filters.status.id}`;
    if (filters.category) query += `&category_id=${filters.category.id}`;
    if (filters.manufacturer) query += `&manufacturer_id=${filters.manufacturer.id}`;
    if (filters.supplier) query += `&supplier_id=${filters.supplier.id}`;
    if (filters.location) query += `&location_id=${filters.location.id}`;
    if (filters.company) query += `&company_id=${filters.company.id}`;
    if (filters.model) query += `&model_id=${filters.model.id}`;
    if (filters.deleted) query += '&status=Deleted';

    // assigned_type is the class name Snipe-IT stores on the asset
    if (assignedUserId) {
        query += `&assigned_to=${assignedUserId}&assigned_type=${encodeURIComponent('App\\Models\\User')}`;
    }

    return query;
};

// The Assets tab's list. With assignedUserId it lists only the assets checked out to that user; search and
// filters then narrow within them.
export default function AssetList({ assignedUserId = null }) {
    const colors = useColors();
    const insets = useSafeAreaInsets();
    const styles = useMemo(() => createStyles(colors), [colors]);
    const { t } = useTranslation();
    const navigation = useNavigation();

    useRedirectIfDenied(PERMISSIONS.ASSETS_VIEW);
    const { denied: createDenied } = usePermission(PERMISSIONS.ASSETS_CREATE);

    const [debouncedSearch, setDebouncedSearch] = useState('');
    // A scan that found nothing opens the list searching for the scanned value. The header's search
    // bar may not exist yet when the param arrives. iOS's takes text as soon as it does, so it's
    // filled when it attaches. Android's is created later, collapsed to an icon, and only takes text
    // once expanded, so it's filled when it gets focus: autoFocus on creation, or the effect below
    // once it exists. The params are then cleared, so scanning the same value again searches again.
    // status=Deleted (as in Snipe-IT's own URL) limits the search to deleted assets.
    const { search: searchParam, status: statusParam } = useLocalSearchParams();
    const searchBarRef = useRef(null);

    const fillSearchBarFromParam = useCallback(() => {
        const searchBar = searchBarRef.current;

        if (!searchParam || !searchBar) {
            return;
        }

        searchBar.setText(searchParam);
        searchBar.blur();
        router.setParams({ search: undefined, status: undefined });
    }, [searchParam]);

    const attachSearchBar = useCallback((searchBar) => {
        searchBarRef.current = searchBar;

        if (Platform.OS === 'ios') {
            fillSearchBarFromParam();
        }
    }, [fillSearchBarFromParam]);

    const [filters, setFilters] = useState(EMPTY_FILTERS);
    const filterSheetRef = useRef(null);
    const [sort, setSort] = useState('created_at');
    const [order, setOrder] = useState('desc');
    const filterIconSource = useIoniconImageSource('funnel-outline', colors.text);
    const addIconSource = useIoniconImageSource('add', colors.text);
    const sortIconSource = useIoniconImageSource('swap-vertical', colors.text);

    const activeFilterCount = useMemo(
        () => Object.values(filters).filter(Boolean).length,
        [filters]
    );

    const debouncedSetSearch = useMemo(
        () => debounce((value) => setDebouncedSearch(value), 300),
        []
    );

    useLayoutEffect(() => {
        navigation.setOptions({
            headerSearchBarOptions: {
                ref: attachSearchBar,
                autoFocus: Boolean(searchParam),
                onFocus: () => {
                    if (Platform.OS === 'android') {
                        fillSearchBarFromParam();
                    }
                },
                placeholder: t('general.search'),
                hideWhenScrolling: false,
                tintColor: colors.primary,
                autoCapitalize: 'none',
                onChangeText: (e) => {
                    debouncedSetSearch(e.nativeEvent.text);
                },
                onCancelButtonPress: () => {
                    debouncedSetSearch.cancel();
                    setDebouncedSearch('');
                },
            },
        });
    }, [navigation, colors.primary, t, debouncedSetSearch, attachSearchBar, fillSearchBarFromParam]);

    useEffect(() => {
        if (!searchParam) {
            return;
        }

        debouncedSetSearch.cancel();
        setDebouncedSearch(searchParam);
        setFilters((previousFilters) => ({ ...previousFilters, deleted: statusParam === 'Deleted' ? true : null }));

        if (Platform.OS === 'android') {
            searchBarRef.current?.focus();
        }
    }, [searchParam, statusParam, debouncedSetSearch]);

    // cancel any pending debounce on unmount so we don't update state after user navigates away
    useEffect(() => () => debouncedSetSearch.cancel(), [debouncedSetSearch]);

    const queryKey = assetKeys.list({ search: debouncedSearch, filters, assignedUserId, sort, order });

    const assetsQuery = useInfiniteQuery({
        queryKey,
        queryFn: ({ pageParam }) => makeRequest({
            url: `/hardware?${buildQuery({ offset: pageParam, search: debouncedSearch, filters, assignedUserId, sort, order })}`,
            method: 'get',
            permissionKey: PERMISSIONS.ASSETS_VIEW,
        }),
        initialPageParam: 0,
        getNextPageParam: (lastPage, allPages) => (
            lastPage?.rows?.length === PAGE_SIZE ? allPages.length * PAGE_SIZE : undefined
        ),
        placeholderData: keepPreviousData,
    });

    useRefreshOnFocus(queryKey);

    const [isManualRefreshing, setIsManualRefreshing] = useState(false);
    const onManualRefresh = async () => {
        setIsManualRefreshing(true);
        await assetsQuery.refetch();
        setIsManualRefreshing(false);
    };

    const data = useMemo(
        () => assetsQuery.data?.pages.flatMap(page => page.rows ?? []) ?? [],
        [assetsQuery.data]
    );

    const loadMore = useCallback(() => {
        if (assetsQuery.hasNextPage && !assetsQuery.isFetchingNextPage) {
            assetsQuery.fetchNextPage();
        }
    }, [assetsQuery]);

    const removeFilter = useCallback((key) => {
        setFilters((prev) => ({ ...prev, [key]: null }));
    }, []);

    const FilterChipRow = useMemo(() => {
        if (activeFilterCount === 0) return null;
        return (
            <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.chipRow}
            >
                {Object.entries(filters).map(([key, value]) =>
                    value != null ? (
                        <FilterChip
                            key={key}
                            label={key === 'deleted' ? t('general.only_deleted') : value.name}
                            onRemove={() => removeFilter(key)}
                        />
                    ) : null
                )}
            </ScrollView>
        );
    }, [filters, activeFilterCount, removeFilter, styles.chipRow, t]);

    const Item = ({ id, asset_tag, name, serial, image, checkedOut, status, deleted }) => {
        const [isImageLoading, setIsImageLoading] = useState(true);

        return (
            <Pressable
                onPress={() => router.push(`/assets/${id}`)}
                style={({ pressed }) => [
                    styles.itemContainer,
                    pressed && styles.itemPressed
                ]}
            >
                <View style={styles.imageContainer}>
                    {image
                        ? (
                            <>
                                <Image
                                    style={styles.image}
                                    source={{ uri: image }}
                                    transition={200}
                                    cachePolicy="memory-disk"
                                    onLoadStart={() => setIsImageLoading(true)}
                                    onLoadEnd={() => setIsImageLoading(false)}
                                />
                                {isImageLoading && (
                                    <ActivityIndicator style={styles.imageLoadingIndicator} color={colors.textSecondary} />
                                )}
                            </>
                        )
                        : <Ionicons name="desktop-outline" size={40} color={colors.textSecondary} />
                    }
                </View>
                <View style={styles.contentContainer}>
                    <Text style={styles.assetTag}>#{asset_tag}</Text>
                    <Text style={styles.assetName}>{decode(name)}</Text>
                    {deleted && (
                        <View style={styles.deletedBadge}>
                            <Text style={styles.deletedBadgeText}>{t('general.deleted')}</Text>
                        </View>
                    )}
                    {checkedOut && (
                        <Text style={styles.checkedOutText}>
                            {t('general.checked_out_to')}<Text style={styles.userName}>{checkedOut.name}</Text>
                        </Text>
                    )}
                    {status.status_type === 'deployable' ?
                        (
                            <Text style={styles.availableText}>{status.name}</Text>
                        ) :
                        <Text style={styles.notAvailableText}>{status.name}</Text>
                    }
                    <Text style={styles.serialText}>{serial ? t('mobile.serial_number_display', { serial }) : t('mobile.serial_number_empty')}</Text>
                </View>
            </Pressable>
        );
    };

    const headerToolbar = (
        <Stack.Toolbar placement="right" buttonContainerColor={colors.headerButtonBackground} tintColor={colors.text}>
            <Stack.Toolbar.Button
                icon={Platform.OS === 'ios' ? 'line.3.horizontal.decrease' : filterIconSource}
                onPress={() => filterSheetRef.current?.present()}
            >
                {activeFilterCount > 0 && <Stack.Toolbar.Badge>{String(activeFilterCount)}</Stack.Toolbar.Badge>}
            </Stack.Toolbar.Button>
            <Stack.Toolbar.Menu
                icon={Platform.OS === 'ios' ? 'arrow.up.arrow.down' : sortIconSource}
                accessibilityLabel={t('mobile.sort')}
            >
                <Stack.Toolbar.Menu inline>
                    {ASSET_SORT_OPTIONS.map((option) => (
                        <Stack.Toolbar.MenuAction
                            key={option.sort}
                            isOn={sort === option.sort}
                            onPress={() => setSort(option.sort)}
                        >
                            {t(option.label)}
                        </Stack.Toolbar.MenuAction>
                    ))}
                </Stack.Toolbar.Menu>
                <Stack.Toolbar.Menu inline>
                    <Stack.Toolbar.MenuAction isOn={order === 'asc'} onPress={() => setOrder('asc')}>
                        {t('mobile.sort_ascending')}
                    </Stack.Toolbar.MenuAction>
                    <Stack.Toolbar.MenuAction isOn={order === 'desc'} onPress={() => setOrder('desc')}>
                        {t('mobile.sort_descending')}
                    </Stack.Toolbar.MenuAction>
                </Stack.Toolbar.Menu>
            </Stack.Toolbar.Menu>
            <Stack.Toolbar.Button
                hidden={createDenied || Boolean(assignedUserId)}
                icon={Platform.OS === 'ios' ? 'plus' : addIconSource}
                onPress={() => router.push('/assets/create')}
            />
        </Stack.Toolbar>
    );

    if (assetsQuery.isPending) {
        return (
            <>
                {headerToolbar}
                <AssetListSkeleton />
            </>
        );
    }

    if (data.length === 0 && !debouncedSearch && activeFilterCount === 0) {
        return (
            <SafeAreaProvider style={styles.container}>
                {headerToolbar}
                <EmptyState
                    icon="file-tray-outline"
                    title={assignedUserId ? t('admin.users.message.user_has_no_assets_assigned') : t('mobile.no_results')}
                    message={assignedUserId ? null : t('mobile.no_results_message')}
                    onRetry={() => assetsQuery.refetch()}
                />
            </SafeAreaProvider>
        );
    }

    if (data.length === 0 && debouncedSearch) {
        return (
            <SafeAreaProvider style={styles.container}>
                {headerToolbar}
                <EmptyState
                    title={t('mobile.search_no_results')}
                    message={t('mobile.search_no_results_message')}
                    onRetry={() => {
                        debouncedSetSearch.cancel();
                        setDebouncedSearch('');
                        searchBarRef.current?.clearText();
                    }}
                    retryLabel={t('mobile.clear_search')}
                />
                <AssetFilterBottomSheet
                    ref={filterSheetRef}
                    filters={filters}
                    onApply={(newFilters) => setFilters(newFilters)}
                />
            </SafeAreaProvider>
        );
    }

    if (data.length === 0 && activeFilterCount > 0) {
        return (
            <SafeAreaProvider style={styles.container}>
                {headerToolbar}
                <EmptyState
                    icon="funnel-outline"
                    title={t('mobile.filter_no_results')}
                    message={t('mobile.filter_no_results_message')}
                    onRetry={() => setFilters(EMPTY_FILTERS)}
                    retryLabel={t('mobile.clear_filters')}
                />
                <AssetFilterBottomSheet
                    ref={filterSheetRef}
                    filters={filters}
                    onApply={(newFilters) => setFilters(newFilters)}
                />
            </SafeAreaProvider>
        );
    }

    return (
        <SafeAreaProvider style={styles.container}>
            {headerToolbar}
            <FlashList
                onEndReached={loadMore}
                onEndReachedThreshold={0.1}
                contentInsetAdjustmentBehavior="automatic"
                contentContainerStyle={{
                    paddingTop: Platform.OS === 'android' ? insets.top + 56 : 0,
                    paddingBottom: 80
                }}
                style={styles.flatlist}
                data={data}
                ListHeaderComponent={FilterChipRow}
                renderItem={({ item }) => <Item
                    id={item.id}
                    asset_tag={item.asset_tag}
                    name={item.model.name}
                    serial={item.serial}
                    image={item.image}
                    // In a user's list every asset is checked out to that user
                    checkedOut={assignedUserId ? null : item.assigned_to}
                    status={item.status_label}
                    deleted={Boolean(item.deleted_at)}
                />
                }
                keyExtractor={item => item.id}
                refreshControl={<RefreshControl refreshing={isManualRefreshing} onRefresh={onManualRefresh} />}
            />
            <AssetFilterBottomSheet
                ref={filterSheetRef}
                filters={filters}
                onApply={(newFilters) => setFilters(newFilters)}
            />
        </SafeAreaProvider>
    );
}

const createStyles = (colors) => StyleSheet.create({
    container: {
        flex: 1,
        backgroundColor: colors.background,
    },
    name: {
        fontWeight: FontWeight.bold,
    },
    flatlist: {
        flex: 1,
        padding: 5,
        flexDirection: 'column',
        gap: 5,
        backgroundColor: colors.background,
        shadowOffset: {
            width: 1,
            height: -1,
        },
        shadowOpacity: 0.10,
        shadowRadius: 20,
    },
    innerText: {
        color: colors.primary,
    },
    itemContainer: {
        width: '100%',
        padding: Spacing.lg,
        marginVertical: Spacing.sm,
        backgroundColor: colors.backgroundTertiary,
        borderRadius: BorderRadius.md,
        flexDirection: 'row',
        gap: Spacing.lg,
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.1,
        shadowRadius: 8,
        elevation: 3,
    },
    itemPressed: {
        backgroundColor: colors.backgroundSecondary,
        transform: [{ scale: 0.995 }],
    },
    imageContainer: {
        width: '25%',
        height: 100,
        justifyContent: 'center',
        alignItems: 'center',
        backgroundColor: colors.backgroundSecondary,
        borderRadius: BorderRadius.sm,
        position: 'relative',
    },
    image: {
        width: 80,
        height: 80,
        borderRadius: BorderRadius.sm,
    },
    imageLoadingIndicator: {
        position: 'absolute',
    },
    contentContainer: {
        flex: 1,
        gap: 6,
    },
    assetTag: {
        fontSize: Typography.caption,
        color: colors.textSecondary,
        fontWeight: FontWeight.medium,
    },
    assetName: {
        fontSize: Typography.bodyLarge,
        fontWeight: FontWeight.semibold,
        color: colors.text,
    },
    checkedOutText: {
        fontSize: Typography.body,
        color: colors.textSecondary,
    },
    userName: {
        color: colors.primary,
        fontWeight: FontWeight.medium,
    },
    availableText: {
        color: colors.success,
        fontWeight: FontWeight.medium,
    },
    notAvailableText: {
        color: colors.danger,
        fontWeight: FontWeight.medium,
    },
    deletedBadge: {
        alignSelf: 'flex-start',
        paddingHorizontal: Spacing.sm,
        paddingVertical: 2,
        borderRadius: BorderRadius.sm,
        backgroundColor: colors.danger + '20',
    },
    deletedBadgeText: {
        fontSize: Typography.caption,
        color: colors.danger,
        fontWeight: FontWeight.semibold,
    },
    serialText: {
        fontSize: Typography.caption,
        color: colors.textSecondary,
    },
    headerButtonGroup: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: Spacing.lg,
        borderRadius: BorderRadius.lg,
        paddingVertical: Spacing.sm,
        paddingHorizontal: Spacing.md,
    },
    filterBadge: {
        position: 'absolute',
        top: -4,
        right: -4,
        minWidth: 14,
        height: 14,
        borderRadius: 7,
        backgroundColor: colors.primary,
        justifyContent: 'center',
        alignItems: 'center',
        paddingHorizontal: 2,
    },
    filterBadgeText: {
        fontSize: 9,
        color: '#ffffff',
        fontWeight: FontWeight.bold,
    },
    chipRow: {
        flexDirection: 'row',
        gap: Spacing.sm,
        paddingHorizontal: Spacing.sm,
        paddingVertical: Spacing.sm,
    },
});
