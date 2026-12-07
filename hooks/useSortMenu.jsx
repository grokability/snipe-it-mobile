import { Platform } from 'react-native';
import { Stack } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { SORT_ORDERS } from '@/helpers/listSort';
import { useColors } from '@/hooks/useThemeColors';
import { useIoniconImageSource } from '@/hooks/useIoniconImageSource';

// An element, not a component: on iOS, Stack.Toolbar drops children that aren't its own types
export function useSortMenu({ options, sort, order, setSort, setOrder }) {
    const { t } = useTranslation();
    const colors = useColors();
    const sortIconSource = useIoniconImageSource('swap-vertical', colors.text);

    return (
        <Stack.Toolbar.Menu
            icon={Platform.OS === 'ios' ? 'arrow.up.arrow.down' : sortIconSource}
            accessibilityLabel={t('mobile.sort')}
        >
            <Stack.Toolbar.Menu inline>
                {options.map((option) => (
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
                {SORT_ORDERS.map((sortOrder) => (
                    <Stack.Toolbar.MenuAction
                        key={sortOrder.order}
                        isOn={order === sortOrder.order}
                        onPress={() => setOrder(sortOrder.order)}
                    >
                        {t(sortOrder.label)}
                    </Stack.Toolbar.MenuAction>
                ))}
            </Stack.Toolbar.Menu>
        </Stack.Toolbar.Menu>
    );
}
