import {View, Text, StyleSheet, RefreshControl, Pressable, Platform} from 'react-native';
import {useContext, useState, useMemo, useCallback} from "react";
import {useInfiniteQuery, keepPreviousData} from '@tanstack/react-query';
import {AuthContext} from "@/context/AuthProvider";
import {makeRequest} from "@/helpers/axiosConfig";
import {consumableKeys} from "@/helpers/queryKeys";
import {useRefreshOnFocus} from "@/hooks/useRefreshOnFocus";
import {PERMISSIONS} from "@/permissions/PermissionKeys";
import {useRedirectIfDenied} from "@/permissions/PermissionContext";
import {SafeAreaProvider, useSafeAreaInsets} from "react-native-safe-area-context";
import {router, Stack} from "expo-router";
import {useColors} from "@/hooks/useThemeColors";
import {Spacing, BorderRadius, Typography, FontWeight} from "@/constants/sizes";
import {FlashList} from "@shopify/flash-list";
import {decode} from "html-entities";
import {useTranslation} from "react-i18next";
import {Image} from "react-native";
import {Ionicons} from "@expo/vector-icons";
import EmptyState from "@/components/ui/EmptyState";
import ListCountCaption from "@/components/ui/ListCountCaption";
import {useListSort} from "@/hooks/useListSort";
import {useSortMenu} from "@/hooks/useSortMenu";

const PAGE_SIZE = 25;

export default function ConsumablesScreen() {
    const colors = useColors();
    const insets = useSafeAreaInsets();
    const styles = useMemo(() => createStyles(colors), [colors]);
    const { t } = useTranslation();

    const { user } = useContext(AuthContext);
    useRedirectIfDenied(PERMISSIONS.CONSUMABLES_VIEW);
    const listSort = useListSort('consumables');
    const { sort, order, isListSortLoaded } = listSort;
    const sortMenu = useSortMenu(listSort);
    const queryKey = consumableKeys.list({ sort, order });

    const consumablesQuery = useInfiniteQuery({
        queryKey,
        queryFn: ({ pageParam }) => makeRequest({
            method: 'get',
            url: `/consumables?limit=${PAGE_SIZE}&offset=${pageParam}&sort=${sort}&order=${order}`,
            permissionKey: PERMISSIONS.CONSUMABLES_VIEW,
        }),
        initialPageParam: 0,
        getNextPageParam: (lastPage, allPages) => (
            lastPage?.rows?.length === PAGE_SIZE ? allPages.length * PAGE_SIZE : undefined
        ),
        placeholderData: keepPreviousData,
        enabled: isListSortLoaded,
    });

    const isUpdating = consumablesQuery.isPlaceholderData;

    useRefreshOnFocus(queryKey);

    const [isManualRefreshing, setIsManualRefreshing] = useState(false);
    const onManualRefresh = async () => {
        setIsManualRefreshing(true);
        await consumablesQuery.refetch();
        setIsManualRefreshing(false);
    };

    const consumables = useMemo(
        () => consumablesQuery.data?.pages.flatMap((page) => page.rows ?? []) ?? [],
        [consumablesQuery.data]
    );

    const loadMore = useCallback(() => {
        if (consumablesQuery.hasNextPage && !consumablesQuery.isFetchingNextPage) {
            consumablesQuery.fetchNextPage();
        }
    }, [consumablesQuery]);

    const Item = ({id, image, name, category, manufacturer, qty, remaining}) => {
        const available = remaining > 0;
        return (
            <Pressable
                onPress={() => router.push(`/consumables/${id}`)}
                style={({pressed}) => [
                    styles.itemContainer,
                    pressed && styles.itemPressed
                ]}
            >
                <View style={styles.imageContainer}>
                    {image
                        ? <Image style={styles.image} src={image} />
                        : <Ionicons name="cube-outline" size={40} color={colors.textSecondary} />
                    }
                </View>
                <View style={styles.contentContainer}>
                    <Text style={styles.itemName}>{decode(name)}</Text>
                    {category?.name ? (
                        <Text style={styles.metaText}>{category.name}</Text>
                    ) : null}
                    {manufacturer?.name ? (
                        <Text style={styles.metaText}>{manufacturer.name}</Text>
                    ) : null}
                    <View style={styles.footer}>
                        <View style={[styles.qtyBadge, available ? styles.qtyBadgeAvailable : styles.qtyBadgeEmpty]}>
                            <Text style={[styles.qtyBadgeText, available ? styles.qtyBadgeTextAvailable : styles.qtyBadgeTextEmpty]}>
                                {remaining}/{qty}
                            </Text>
                        </View>
                        <View style={[styles.availDot, available ? styles.availDotGreen : styles.availDotRed]} />
                        <Text style={[styles.availText, available ? styles.availTextGreen : styles.availTextRed]}>
                            {available ? t('mobile.available') : t('mobile.out_of_stock')}
                        </Text>
                    </View>
                </View>
            </Pressable>
        );
    };

    const headerToolbar = (
        <Stack.Toolbar placement="right" backgroundColor={colors.backgroundSecondary} buttonContainerColor={colors.headerButtonBackground} tintColor={colors.text}>
            {sortMenu}
        </Stack.Toolbar>
    );

    const countCaption = consumablesQuery.data
        ? <ListCountCaption label={t('general.countable.consumables', { count: consumablesQuery.data.pages[0].total })} isUpdating={isUpdating} />
        : null;

    if (!consumablesQuery.isPending && consumables.length === 0) {
        return (
            <SafeAreaProvider style={styles.container}>
                {headerToolbar}
                <EmptyState
                    icon="file-tray-outline"
                    title={t('mobile.no_results')}
                    message={t('mobile.no_results_message')}
                    onRetry={() => consumablesQuery.refetch()}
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
                maintainVisibleContentPosition={{ disabled: true }}
                contentInsetAdjustmentBehavior="automatic"
                contentContainerStyle={{
                    paddingTop: Platform.OS === 'android' ? insets.top + 56 : 0,
                    paddingBottom: 80
                }}
                style={styles.flatlist}
                data={consumables}
                ListHeaderComponent={countCaption}
                estimatedItemSize={120}
                extraData={isUpdating}
                renderItem={({item}) => (
                    <View style={isUpdating && styles.updatingRow}>
                        <Item
                            id={item.id}
                            image={item.image}
                            name={item.name}
                            category={item.category}
                            manufacturer={item.manufacturer}
                            qty={item.qty}
                            remaining={item.remaining}
                        />
                    </View>
                )}
                keyExtractor={item => item.id}
                refreshControl={<RefreshControl refreshing={isManualRefreshing} onRefresh={onManualRefresh} />}
            />
        </SafeAreaProvider>
    );
}

const createStyles = (colors) => StyleSheet.create({
    updatingRow: {
        opacity: 0.5,
    },
    container: {
        flex: 1,
        backgroundColor: colors.background,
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
    },
    image: {
        width: 80,
        height: 80,
        borderRadius: BorderRadius.sm,
    },
    contentContainer: {
        flex: 1,
        gap: 4,
    },
    itemName: {
        fontSize: Typography.bodyLarge,
        fontWeight: FontWeight.semibold,
        color: colors.text,
    },
    metaText: {
        fontSize: Typography.body,
        color: colors.textSecondary,
    },
    footer: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: Spacing.sm,
        marginTop: Spacing.xs,
    },
    qtyBadge: {
        paddingHorizontal: Spacing.sm,
        paddingVertical: 2,
        borderRadius: BorderRadius.sm,
    },
    qtyBadgeAvailable: {
        backgroundColor: colors.successBackground ?? colors.success + '22',
    },
    qtyBadgeEmpty: {
        backgroundColor: colors.dangerBackground ?? colors.danger + '22',
    },
    qtyBadgeText: {
        fontSize: Typography.caption,
        fontWeight: FontWeight.semibold,
    },
    qtyBadgeTextAvailable: {
        color: colors.success,
    },
    qtyBadgeTextEmpty: {
        color: colors.danger,
    },
    availDot: {
        width: 7,
        height: 7,
        borderRadius: 4,
    },
    availDotGreen: {
        backgroundColor: colors.success,
    },
    availDotRed: {
        backgroundColor: colors.danger,
    },
    availText: {
        fontSize: Typography.caption,
        fontWeight: FontWeight.medium,
    },
    availTextGreen: {
        color: colors.success,
    },
    availTextRed: {
        color: colors.danger,
    },
});
