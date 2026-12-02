/** Small differences of wording between Windows and macOS. */
export const onMac = (): boolean => typeof navigator !== "undefined" && /Mac/i.test(navigator.platform || navigator.userAgent || "");

/** A shortcut as this computer writes it: Ctrl+K on Windows, ⌘K on a Mac. Text without a shortcut is returned as it was. */
export const keyText = (text: string, mac: boolean = onMac()): string => (mac ? text.replace(/Ctrl\+Shift\+/g, "⌘⇧").replace(/Ctrl[+ ]/g, "⌘") : text);
