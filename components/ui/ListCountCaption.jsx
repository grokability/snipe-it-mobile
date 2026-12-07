import { useMemo } from 'react';
import { View, Text, ActivityIndicator, StyleSheet } from 'react-native';
import { useColors } from '@/hooks/useThemeColors';
import { Spacing, Typography, FontWeight } from '@/constants/sizes';

export default function ListCountCaption({ label, isUpdating = false }) {
    const colors = useColors();
    const styles = useMemo(() => createStyles(colors), [colors]);

    return (
        <View style={styles.row}>
            <Text style={styles.caption}>{label}</Text>
            {isUpdating && <ActivityIndicator size="small" color={colors.textSecondary} />}
        </View>
    );
}

const createStyles = (colors) => StyleSheet.create({
    row: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: Spacing.sm,
        minHeight: 20,
        paddingHorizontal: Spacing.sm,
        paddingTop: Spacing.xs,
    },
    caption: {
        fontSize: Typography.caption,
        fontWeight: FontWeight.medium,
        color: colors.textSecondary,
    },
});
