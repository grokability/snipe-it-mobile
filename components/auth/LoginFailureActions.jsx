import React from 'react';
import { Button, Platform, StyleSheet, View } from 'react-native';
import * as Application from 'expo-application';
import * as Clipboard from 'expo-clipboard';
import * as Burnt from 'burnt';
import { useTranslation } from 'react-i18next';
import { askToShareHeldReport } from '@/helpers/pendingErrorReports';
import { getErrorReportReference } from '@/helpers/errorReportReference';
import { buildErrorReportDiscussionUrl } from '@/helpers/errorReportDiscussion';
import { useOpenExternalUrl } from '@/hooks/useOpenExternalUrl';
import { Spacing } from '@/constants/sizes';

function sentReferenceFor(eventId) {
    if (!eventId) {
        return null;
    }

    if (getErrorReportReference()?.eventId !== eventId) {
        return null;
    }

    return eventId;
}

function failureDetails({ stage, code, eventId, failedAt }) {
    const release = process.env.EXPO_PUBLIC_RELEASE_NUMBER ?? Application.nativeApplicationVersion;
    const reference = sentReferenceFor(eventId);
    const lines = [
        `Snipe-IT Mobile ${release} (${Application.nativeBuildVersion})`,
        `${Platform.OS} ${Platform.Version}`,
        `stage: ${stage}`,
        `reason: ${code}`,
        `time: ${failedAt}`,
    ];

    if (reference) {
        lines.push(`reference: ${reference}`);
    }

    return lines.join('\n');
}

export default function LoginFailureActions({ failure, onUseToken }) {
    const { t } = useTranslation();
    const openExternalUrl = useOpenExternalUrl();

    const handleCopyDetails = async () => {
        const copied = await Clipboard.setStringAsync(failureDetails(failure));
        Burnt.toast({
            title: copied ? t('general.copied') : t('general.error'),
            preset: copied ? 'done' : 'error',
            duration: 1.5,
        });
    };

    const handleGetHelp = () => {
        const reference = sentReferenceFor(failure.eventId);

        if (!reference && askToShareHeldReport(failure.eventId)) {
            return;
        }

        openExternalUrl(buildErrorReportDiscussionUrl(reference));
    };

    return (
        <View style={styles.actions}>
            <Button title={t('mobile.login_use_token_instead')} onPress={() => onUseToken()} />
            <Button title={t('mobile.login_copy_details')} onPress={() => handleCopyDetails()} />
            <Button title={t('mobile.login_get_help')} onPress={() => handleGetHelp()} />
        </View>
    );
}

const styles = StyleSheet.create({
    actions: {
        gap: Spacing.sm,
        marginTop: Spacing.sm,
    },
});
