import {View, Text, StyleSheet, RefreshControl, Pressable, Platform} from 'react-native';
import {useContext, useState, useMemo, useCallback} from "react";
import {useInfiniteQuery, keepPreviousData} from '@tanstack/react-query';
import {AuthContext} from "@/context/AuthProvider";
import {makeRequest} from "@/helpers/axiosConfig";
import {accessoryKeys} from "@/helpers/queryKeys";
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

export default function AccessoriesScreen() {
    const colors = useColors();
    const insets = useSafeAreaInsets();
    const styles = useMemo(() => createStyles(colors), [colors]);
    const { t } = useTranslation();

    const { user } = useContext(AuthContext);
    useRedirectIfDenied(PERMISSIONS.ACCESSORIES_VIEW);
    const listSort = useListSort('accessories');
    const { sort, order, isListSortLoaded } = listSort;
    const sortMenu = useSortMenu(listSort);
    const queryKey = accessoryKeys.list({ sort, order });

    const accessoriesQuery = useInfiniteQuery({
        queryKey,
        queryFn: ({ pageParam }) => makeRequest({
            method: 'get',
            url: `/accessories?limit=${PAGE_SIZE}&offset=${pageParam}&sort=${sort}&order=${order}`,
            permissionKey: PERMISSIONS.ACCESSORIES_VIEW,
        }),
        initialPageParam: 0,
        getNextPageParam: (lastPage, allPages) => (
            lastPage?.rows?.length === PAGE_SIZE ? allPages.length * PAGE_SIZE : undefined
        ),
        placeholderData: keepPreviousData,
        enabled: isListSortLoaded,
    });

    const isUpdating = accessoriesQuery.isPlaceholderData;

    useRefreshOnFocus(queryKey);

    const [isManualRefreshing, setIsManualRefreshing] = useState(false);
    const onManualRefresh = async () => {
        setIsManualRefreshing(true);
        await accessoriesQuery.refetch();
        setIsManualRefreshing(false);
    };

    const accessories = useMemo(
        () => accessoriesQuery.data?.pages.flatMap((page) => page.rows ?? []) ?? [],
        [accessoriesQuery.data]
    );

    const loadMore = useCallback(() => {
        if (accessoriesQuery.hasNextPage && !accessoriesQuery.isFetchingNextPage) {
            accessoriesQuery.fetchNextPage();
        }
    }, [accessoriesQuery]);

    const Item = ({id, image, name, category, manufacturer, qty, remaining_qty}) => {
        const available = remaining_qty > 0;
        return (
            <Pressable
                onPress={() => router.push(`/accessories/${id}`)}
                style={({pressed}) => [
                    styles.itemContainer,
                    pressed && styles.itemPressed
                ]}
            >
                <View style={styles.imageContainer}>
                    {image
                        ? <Image style={styles.image} src={image} />
                        : <Ionicons name="headset-outline" size={40} color={colors.textSecondary} />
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
                                {remaining_qty}/{qty}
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

    const countCaption = accessoriesQuery.data
        ? <ListCountCaption label={t('general.countable.accessories', { count: accessoriesQuery.data.pages[0].total })} isUpdating={isUpdating} />
        : null;

    if (!accessoriesQuery.isPending && accessories.length === 0) {
        return (
            <SafeAreaProvider style={styles.container}>
                {headerToolbar}
                <EmptyState
                    icon="file-tray-outline"
                    title={t('mobile.no_results')}
                    message={t('mobile.no_results_message')}
                    onRetry={() => accessoriesQuery.refetch()}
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
                data={accessories}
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
                            remaining_qty={item.remaining_qty}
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
