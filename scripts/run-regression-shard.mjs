// Stable per-file shards. One test process at a time avoids concurrent large
// Vite/PGlite module graphs; TAP retains the child signal and assertion details.
import {readdir,mkdir,writeFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {spawn} from 'node:child_process';
const index=Number(process.env.QA_SHARD_INDEX??0),count=Number(process.env.QA_SHARD_COUNT??1);
if(!Number.isInteger(count)||count<1||count>16||!Number.isInteger(index)||index<0||index>=count)throw Error('Invalid regression shard');
const all=(await readdir('.')).filter(f=>f.endsWith('.test.mjs')).sort();
const files=all.filter(f=>createHash('sha256').update(f).digest().readUInt32BE(0)%count===index);
if(!files.length)throw Error('Empty regression shard');
await mkdir('.media-build/regression',{recursive:true});
await writeFile(`.media-build/regression/shard-${index}.json`,JSON.stringify({index,count,totalFiles:all.length,files},null,2));
console.log(`Regression shard ${index+1}/${count}: ${files.length}/${all.length} files`);
const child=spawn(process.execPath,['--test','--test-concurrency=1','--test-reporter=tap',...files],{stdio:'inherit',env:process.env});
child.on('error',()=>{process.exitCode=1});child.on('exit',(code,signal)=>{if(signal)console.error('REGRESSION_PROCESS_SIGNAL',signal);process.exitCode=code??1});
