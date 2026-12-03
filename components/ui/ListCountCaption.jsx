import { useMemo } from 'react';
import { Text, StyleSheet } from 'react-native';
import { useColors } from '@/hooks/useThemeColors';
import { Spacing, Typography, FontWeight } from '@/constants/sizes';

export default function ListCountCaption({ label }) {
    const colors = useColors();
    const styles = useMemo(() => createStyles(colors), [colors]);

    return <Text style={styles.caption}>{label}</Text>;
}

const createStyles = (colors) => StyleSheet.create({
    caption: {
        fontSize: Typography.caption,
        fontWeight: FontWeight.medium,
        color: colors.textSecondary,
        paddingHorizontal: Spacing.sm,
        paddingTop: Spacing.xs,
    },
});
