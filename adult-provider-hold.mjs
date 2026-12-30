// Explicit emergency hold on new external AI in the adult-only frozen release.
// Default OFF; unknown nonempty settings fail closed for AI, never app startup.
export function adultProviderHold(env=process.env){const value=env.CONTINUUM_ADULT_PROVIDER_HOLD;return value!==undefined&&value!==''&&value!=='0';}
export function adultProviderHoldError(){return Object.assign(Error('New AI features are temporarily unavailable. Saved recordings and regular lessons remain available. You can explicitly choose your device voice.'),{status:503,code:'ADULT_PROVIDER_HOLD'});}
