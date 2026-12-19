// Off unless an isolated environment explicitly opts in.
export const trialEnabled=(env=process.env)=>env.AI_MODEL_MIGRATION_TRIAL==='1';
export const defaultOpenAIText=(env=process.env)=>trialEnabled(env)?'gpt-6-luna':'gpt-4o-mini';
export const isLuna=model=>/^gpt-6-luna(?:$|-)/.test(model);
export const lunaResponseOptions=model=>isLuna(model)?{reasoning:{effort:'none'}}:{};
export function openAISpeechModel(env=process.env){
 const model=env.OPENAI_TTS_MODEL||'gpt-4o-mini-tts';
 return trialEnabled(env)&&/^(?:gpt-4o-mini-tts|tts-1)(?:$|-)/.test(model)?null:model;
}
