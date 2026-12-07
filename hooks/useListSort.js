import AsyncStorage from '@react-native-async-storage/async-storage';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { LIST_SORTS, SORT_ORDERS } from '@/helpers/listSort';
import { listSortKeys } from '@/helpers/queryKeys';

const getStorageKey = (listName) => `list_sort_${listName}`;

const getDefaultListSort = (listName) => ({
    sort: LIST_SORTS[listName].defaultSort,
    order: LIST_SORTS[listName].defaultOrder,
});

const readSavedListSort = async (listName) => {
    let savedListSort;

    try {
        savedListSort = JSON.parse(await AsyncStorage.getItem(getStorageKey(listName)));
    } catch {
        return getDefaultListSort(listName);
    }

    const isKnownSort = LIST_SORTS[listName].options.some((option) => option.sort === savedListSort?.sort);
    const isKnownOrder = SORT_ORDERS.some((sortOrder) => sortOrder.order === savedListSort?.order);

    if (!isKnownSort || !isKnownOrder) {
        return getDefaultListSort(listName);
    }

    return { sort: savedListSort.sort, order: savedListSort.order };
};

export function useListSort(listName) {
    const queryClient = useQueryClient();
    const queryKey = listSortKeys.detail(listName);

    const listSortQuery = useQuery({
        queryKey,
        queryFn: () => readSavedListSort(listName),
        staleTime: Infinity,
        gcTime: Infinity,
    });

    const listSort = listSortQuery.data ?? getDefaultListSort(listName);

    const saveListSort = (nextListSort) => {
        queryClient.setQueryData(queryKey, nextListSort);
        AsyncStorage.setItem(getStorageKey(listName), JSON.stringify(nextListSort)).catch(() => {});
    };

    return {
        options: LIST_SORTS[listName].options,
        sort: listSort.sort,
        order: listSort.order,
        isListSortLoaded: listSortQuery.isSuccess,
        setSort: (sort) => saveListSort({ ...listSort, sort }),
        setOrder: (order) => saveListSort({ ...listSort, order }),
    };
}
