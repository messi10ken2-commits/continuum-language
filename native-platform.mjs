export const isNative=()=>globalThis.Capacitor?.isNativePlatform?.()===true;
export const isNativeIOS=()=>isNative()&&globalThis.Capacitor?.getPlatform?.()==='ios';
export const isAppHidden=()=>!!globalThis.document?.hidden||!!globalThis.document?.documentElement?.classList?.contains('native-inactive');

export const isNativeAndroid=()=>isNative()&&globalThis.Capacitor?.getPlatform?.()==='android';
