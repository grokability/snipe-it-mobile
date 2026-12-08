import {
    BottomSheetModal,
    useBottomSheet
} from "@expo/ui/community/bottom-sheet";
import { Platform, Pressable, StyleSheet, Text } from "react-native";
import React, { forwardRef, useMemo, useRef } from "react";
import { useColors } from "@/hooks/useThemeColors";
import { useTranslation } from "react-i18next";
import { useSelectListBottomSheet } from "@/components/bottomSheets/useSelectListBottomSheet";
import SelectListContent from "@/components/bottomSheets/SelectListContent";
import { SheetHeaderButton } from "@/components/bottomSheets/SheetHeaderButton";
import { BorderRadius, FontWeight, Spacing, Typography } from "@/constants/sizes";

export const SNAP_POINTS = ['60%', '90%'];
// @expo/ui's half-height Android sheet keeps full-height content and hides the bottom of it
export const ANDROID_FOOTER_SNAP_POINTS = ['90%'];

export const CloseBtn = () => {
    const { close } = useBottomSheet();
    const { t } = useTranslation();
    return <SheetHeaderButton title={t('general.close')} onPress={() => close()} />;
};

export const ClearSelectionButton = ({ onPress }) => {
    const colors = useColors();
    const styles = useMemo(() => createStyles(colors), [colors]);
    const { t } = useTranslation();
    return (
        <Pressable
            onPress={() => onPress()}
            style={({ pressed }) => [styles.clearButton, pressed && styles.clearButtonPressed]}
        >
            <Text style={styles.clearButtonText}>{t('general.clear_selection')}</Text>
        </Pressable>
    );
};

// Shared implementation behind all Select*BottomSheet pickers (status, model, category, etc.)
// so fetch/pagination/search/styling stays consistent across the whole family.
const SelectListBottomSheet = forwardRef((props, ref) => {
    const {
        title,
        endpoint,
        onSelect,
        selectedValue,
        avatarStyle = 'square',
        clearable = false,
    } = props;

    const colors = useColors();
    const { t } = useTranslation();

    const selectListProps = useSelectListBottomSheet({
        endpoint,
        selectedValue,
        onSelect,
        onSelected: () => ref.current?.close(),
    });
    const { fetchInitial, handleReset } = selectListProps;

    // @expo/ui's BottomSheet only reports the current index (no fromIndex/toIndex pair
    // like gorhom's onAnimate), so track the previous index ourselves to detect "just opened".
    const prevIndexRef = useRef(-1);
    const handleIndexChange = (index) => {
        if (prevIndexRef.current < 0 && index >= 0) {
            fetchInitial();
        }
        prevIndexRef.current = index;
    };

    const handleDismiss = () => {
        handleReset();
        prevIndexRef.current = -1;
    };

    const backgroundStyle = Platform.OS === 'ios' ? undefined : { backgroundColor: colors.background };

    return (
        <BottomSheetModal
            index={0}
            ref={ref}
            snapPoints={clearable && Platform.OS === 'android' ? ANDROID_FOOTER_SNAP_POINTS : SNAP_POINTS}
            backgroundStyle={backgroundStyle}
            enablePanDownToClose
            onChange={handleIndexChange}
            onDismiss={handleDismiss}
        >
            <SelectListContent
                {...selectListProps}
                title={title}
                avatarStyle={avatarStyle}
                selectedValue={selectedValue}
                headerAction={<CloseBtn />}
                footer={clearable && selectedValue ? (
                    <ClearSelectionButton
                        onPress={() => {
                            onSelect(null);
                            ref.current?.close();
                        }}
                    />
                ) : null}
            />
        </BottomSheetModal>
    );
});

const createStyles = (colors) => StyleSheet.create({
    clearButton: {
        backgroundColor: colors.backgroundTertiary,
        borderRadius: BorderRadius.md,
        paddingVertical: Spacing.md,
        alignItems: 'center',
    },
    clearButtonPressed: {
        opacity: 0.8,
    },
    clearButtonText: {
        color: colors.text,
        fontSize: Typography.bodyLarge,
        fontWeight: FontWeight.semibold,
    },
});

export default SelectListBottomSheet;
