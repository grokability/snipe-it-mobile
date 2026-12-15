import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ActivityIndicator, StyleSheet, Text, TextInput, TouchableOpacity, View } from "react-native";
import { router, Stack, useFocusEffect, useLocalSearchParams } from "expo-router";
import debounce from 'lodash/debounce';
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useTranslation } from "react-i18next";
import CameraToggleButton from "@/components/camera/CameraToggleButton";
import KeyboardIcon from "@expo/material-symbols/keyboard.xml";
import PhotoCameraIcon from "@expo/material-symbols/photo_camera.xml";
import { useColors } from "@/hooks/useThemeColors";
import { useOpenScannedCode } from "@/hooks/useOpenScannedCode";
import { BorderRadius, Spacing, Typography } from "@/constants/sizes";

// A scanner that sends no Enter is taken to have finished once it goes quiet this long
const QUIET_FLUSH_MS = 250;
const QUIET_FLUSH_MIN_LENGTH = 4;
// Input this soon after a scan is dropped: a trailing line feed, or the scanner reading the label twice
const BLANKING_MS = 500;

const TYPE_ICONS = {
    ios: { off: 'keyboard', on: 'keyboard.fill' },
    android: { off: KeyboardIcon, on: KeyboardIcon },
};
const CAMERA_ICONS = {
    ios: { off: 'camera', on: 'camera.fill' },
    android: { off: PhotoCameraIcon, on: PhotoCameraIcon },
};

// For scanners in keyboard mode: they type the code into the focused field and press Enter.
export default function HardwareScanner({ onUseCamera }) {
    const { mode } = useLocalSearchParams();
    const isAuditMode = mode === 'audit';
    const { t } = useTranslation();
    const colors = useColors();
    const styles = useMemo(() => createStyles(colors), [colors]);
    const insets = useSafeAreaInsets();
    const inputRef = useRef(null);
    const lastScanAtRef = useRef(0);
    const isOpeningRef = useRef(false);
    const [isTyping, setIsTyping] = useState(false);
    const [isOpening, setIsOpening] = useState(false);

    const { openScannedCode } = useOpenScannedCode({ isAuditMode });

    const submitScan = useCallback(async (rawValue) => {
        const data = rawValue.trim().split(/[\r\n]+/)[0];
        inputRef.current?.clear();

        if (data === '' || isOpeningRef.current) {
            return;
        }

        lastScanAtRef.current = Date.now();
        isOpeningRef.current = true;
        setIsOpening(true);
        const opened = await openScannedCode({ data, symbology: 'unknown' });
        isOpeningRef.current = false;
        setIsOpening(false);

        if (!opened) {
            inputRef.current?.focus();
        }
    }, [openScannedCode]);

    const quietFlush = useMemo(() => debounce((text) => submitScan(text), QUIET_FLUSH_MS), [submitScan]);

    useEffect(() => () => quietFlush.cancel(), [quietFlush]);

    useFocusEffect(useCallback(() => {
        inputRef.current?.focus();
    }, []));

    const handleChangeText = (text) => {
        if (Date.now() - lastScanAtRef.current < BLANKING_MS) {
            inputRef.current?.clear();
            return;
        }

        if (!isTyping && text.trim().length >= QUIET_FLUSH_MIN_LENGTH) {
            quietFlush(text);
            return;
        }

        quietFlush.cancel();
    };

    const handleSubmitEditing = (text) => {
        quietFlush.cancel();
        submitScan(text);
    };

    // The keyboard only appears or hides when the field is focused again
    const toggleTyping = (enabled) => {
        setIsTyping(enabled);
        inputRef.current?.blur();
        setTimeout(() => {
            inputRef.current?.focus();
        }, 0);
    };

    return (
        <View style={[styles.container, { paddingTop: insets.top + 56 }]}>
            <Stack.Screen options={{ headerShown: false }} />

            <TouchableOpacity style={[styles.closeButton, { top: insets.top + 8 }]} onPress={() => router.back()}>
                <Text style={styles.closeButtonText}>✕</Text>
            </TouchableOpacity>

            <View style={styles.inputRow}>
                {/* No value prop: a controlled TextInput drops characters typed faster than JS can keep up */}
                <TextInput
                    ref={inputRef}
                    style={styles.input}
                    onChangeText={(text) => handleChangeText(text)}
                    onSubmitEditing={(event) => handleSubmitEditing(event.nativeEvent.text)}
                    placeholder={t('mobile.hardware_scan_placeholder')}
                    placeholderTextColor={colors.textMuted}
                    autoFocus
                    showSoftInputOnFocus={isTyping}
                    submitBehavior="submit"
                    returnKeyType="go"
                    autoCorrect={false}
                    autoCapitalize="none"
                    spellCheck={false}
                    autoComplete="off"
                    importantForAutofill="no"
                    contextMenuHidden
                />
                {isOpening && <ActivityIndicator style={styles.openingIndicator} color={colors.textSecondary} />}
            </View>

            <View style={styles.buttons}>
                <CameraToggleButton
                    label={t('mobile.hardware_scan_type')}
                    isOn={isTyping}
                    onToggle={(enabled) => toggleTyping(enabled)}
                    iosSymbol={TYPE_ICONS.ios}
                    androidIcon={TYPE_ICONS.android}
                />
                <CameraToggleButton
                    label={t('mobile.hardware_scan_use_camera')}
                    isOn={false}
                    onToggle={() => onUseCamera()}
                    iosSymbol={CAMERA_ICONS.ios}
                    androidIcon={CAMERA_ICONS.android}
                />
            </View>

            <Text style={styles.helpText}>{t('mobile.hardware_scan_help')}</Text>
        </View>
    );
}

const createStyles = (colors) => StyleSheet.create({
    container: {
        flex: 1,
        backgroundColor: colors.background,
        paddingHorizontal: Spacing.lg,
        gap: Spacing.lg,
    },
    closeButton: {
        position: 'absolute',
        left: Spacing.lg,
        backgroundColor: colors.backgroundTertiary,
        width: 36,
        height: 36,
        borderRadius: 18,
        alignItems: 'center',
        justifyContent: 'center',
        zIndex: 20,
    },
    closeButtonText: {
        color: colors.text,
        fontSize: 16,
        fontWeight: 'bold',
    },
    inputRow: {
        justifyContent: 'center',
    },
    input: {
        borderWidth: 1,
        borderColor: colors.border,
        borderRadius: BorderRadius.md,
        paddingVertical: Spacing.lg,
        paddingHorizontal: Spacing.lg,
        paddingRight: 48,
        fontSize: Typography.title,
        color: colors.text,
        backgroundColor: colors.backgroundTertiary,
    },
    openingIndicator: {
        position: 'absolute',
        right: Spacing.lg,
    },
    buttons: {
        flexDirection: 'row',
        justifyContent: 'space-between',
    },
    helpText: {
        fontSize: Typography.body,
        color: colors.textSecondary,
        lineHeight: 20,
    },
});
