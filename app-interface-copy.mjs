const locales=['ja','es','pt','zh','fr','ko','id','ru','ar'];
const rows=[
 ['Reminder time','通知する時刻','Hora del recordatorio','Horário do lembrete','提醒时间','Heure du rappel','알림 시간','Waktu pengingat','Время напоминания','وقت التذكير'],
 ['Premium benefits','Premiumの機能','Ventajas de Premium','Recursos Premium','Premium 功能','Avantages Premium','Premium 기능','Fitur Premium','Возможности Premium','مزايا Premium']
];
export const appInterfaceCopy=Object.fromEntries(rows.map(([key,...values])=>[key,Object.fromEntries(locales.map((locale,i)=>[locale,values[i]]))]));
