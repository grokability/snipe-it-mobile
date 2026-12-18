import { useState } from "react";
import CameraScanner from "@/components/scanner/CameraScanner";
import HardwareScanner from "@/components/scanner/HardwareScanner";
import { getScannerType } from "@/helpers/scannerType";

export default function ScannerScreen() {
    const [scannerType, setScannerType] = useState(getScannerType);

    if (scannerType === 'hardware') {
        return <HardwareScanner onUseCamera={() => setScannerType('camera')} />;
    }

    return <CameraScanner />;
}
