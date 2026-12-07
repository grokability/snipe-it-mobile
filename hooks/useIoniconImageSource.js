import { useEffect, useState } from 'react';
import { Platform } from 'react-native';
import { Ionicons } from '@expo/vector-icons';

export function useIoniconImageSource(name, color, size = 24) {
    const [imageSource, setImageSource] = useState(null);

    useEffect(() => {
        if (Platform.OS !== 'android') {
            return;
        }

        let isCurrent = true;

        Ionicons.getImageSource(name, size, color).then((source) => {
            if (isCurrent) {
                setImageSource(source);
            }
        });

        return () => {
            isCurrent = false;
        };
    }, [name, size, color]);

    return imageSource;
}
