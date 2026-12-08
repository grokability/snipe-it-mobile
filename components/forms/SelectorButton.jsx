import React, {useMemo} from 'react';
import {Pressable, StyleSheet, Text, View} from 'react-native';
import {Ionicons} from '@expo/vector-icons';
import {useTranslation} from 'react-i18next';
import {FormRow} from "@/components/forms/FormRow";
import {useColors} from "@/hooks/useThemeColors";
import {Spacing, BorderRadius, Typography} from "@/constants/sizes";

export const SelectorButton = ({label, value, onPress, placeholder, helperText, onClear}) => {
    const colors = useColors();
    const styles = useMemo(() => createStyles(colors), [colors]);
    const {t} = useTranslation();
    const showsClearButton = !!value && !!onClear;
    return (
        <FormRow label={label}>
            <Pressable
                onPress={onPress}
                style={({pressed}) => [
                    styles.selectorButton,
                    pressed && styles.selectorButtonPressed,
                ]}
            >
                <Text style={[styles.selectorButtonText, !value && {color: colors.textMuted}]}>
                    {value || placeholder}
                </Text>
                <View style={styles.trailingIcons}>
                    {showsClearButton && (
                        <Pressable
                            onPress={() => onClear()}
                            hitSlop={8}
                            accessibilityRole="button"
                            accessibilityLabel={t('general.clear_selection')}
                            style={({pressed}) => pressed && styles.selectorButtonPressed}
                        >
                            <Ionicons name="close-circle" size={20} color={colors.textMuted} />
                        </Pressable>
                    )}
                    <Ionicons name="chevron-down" size={16} color={colors.textMuted} />
                </View>
            </Pressable>
            {helperText && <Text style={styles.helperText}>{helperText}</Text>}
        </FormRow>
    );
};

const createStyles = (colors) => StyleSheet.create({
    selectorButton: {
        borderWidth: 1,
        borderColor: colors.border,
        borderRadius: BorderRadius.sm,
        padding: Spacing.md,
        backgroundColor: colors.backgroundTertiary,
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
    },
    selectorButtonPressed: {
        opacity: 0.7,
    },
    selectorButtonText: {
        flex: 1,
        fontSize: Typography.bodyLarge,
        color: colors.text,
    },
    trailingIcons: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: Spacing.sm,
    },
    helperText: {
        fontSize: Typography.caption,
        color: colors.textSecondary,
    },
});
