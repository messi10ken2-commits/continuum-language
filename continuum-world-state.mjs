export const validWorldLanguage=value=>['ja','en','es','pt'].includes(value);
export async function worldState(c,userId,language='ja',lock=false){
 if(!validWorldLanguage(language))throw Object.assign(Error('Choose a supported World language'),{status:400});
 await c.query('INSERT INTO world_profiles(user_id) VALUES($1) ON CONFLICT DO NOTHING',[userId]);
 const base=(await c.query('SELECT * FROM world_profiles WHERE user_id=$1'+(lock?' FOR UPDATE':''),[userId])).rows[0];
 if(language==='ja')return base;
 await c.query('INSERT INTO world_language_profiles(user_id,language) VALUES($1,$2) ON CONFLICT DO NOTHING',[userId,language]);
 const local=(await c.query('SELECT * FROM world_language_profiles WHERE user_id=$1 AND language=$2'+(lock?' FOR UPDATE':''),[userId,language])).rows[0];
 return {...base,...local};
}
export async function writeWorldState(c,userId,language,column,value){
 if(!validWorldLanguage(language)||!['conversation_settings','experience_state','story_choices'].includes(column))throw Error('Invalid World state field');
 const params=[userId,JSON.stringify(value)];
 if(language!=='ja')params.push(language);
 await c.query('UPDATE '+(language==='ja'?'world_profiles':'world_language_profiles')+' SET '+column+'=$2::jsonb,updated_at=now() WHERE user_id=$1'+(language==='ja'?'':' AND language=$3'),params);
}
