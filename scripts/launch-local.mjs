/** Local-only one-command demo orchestration. No production key handling. */
import {spawn, spawnSync} from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import {setTimeout as delay} from 'node:timers/promises';
const ROOT=path.resolve(import.meta.dirname,'..');
process.chdir(ROOT);
const children=[];
const command=(script,args=[])=>{
  const bin=process.platform==='win32'?'cmd.exe':'npm';
  const argv=process.platform==='win32'?['/d','/s','/c',`npm run ${script}${args.length?' '+args.join(' '):''}`]:['run',script,...args];
  const p=spawn(bin,argv,{cwd:ROOT,stdio:'inherit',windowsHide:false});children.push(p);return p;
};
const onetime=async(script)=>{
  const p=command(script); const code=await new Promise((resolve,reject)=>{p.once('exit',resolve);p.once('error',reject)});
  if(code!==0)throw Error(`${script} exited with ${code}`);
};
const isUp=async(url)=>{try{const r=await fetch(url,{signal:AbortSignal.timeout(1200)});return r.ok;}catch{return false;}};
const rpc=async(method,params=[])=>{const res=await fetch('http://127.0.0.1:8545',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({jsonrpc:'2.0',id:1,method,params}),signal:AbortSignal.timeout(2000)});return (await res.json()).result;};
const waitRpc=async()=>{for(let i=0;i<80;i++){try{if((await rpc('eth_chainId'))==='0x7a69')return;}catch{}await delay(500);}throw Error('Hardhat RPC did not become available on 127.0.0.1:8545.');};
const openBrowser=()=>{
  const url='http://127.0.0.1:5173';
  console.log('Dashboard URL: '+url);
  // WSL Ubuntu typically uses a browser installed on Windows, not xdg-open.
  const isWSL=process.platform==='linux' && (
    Boolean(process.env.WSL_INTEROP) ||
    (fs.existsSync('/proc/sys/kernel/osrelease') && fs.readFileSync('/proc/sys/kernel/osrelease','utf8').toLowerCase().includes('microsoft'))
  );
  const candidates=isWSL
    ? [['wslview',[url]],['cmd.exe',['/c','start','',url]]]
    : process.platform==='win32' ? [['cmd.exe',['/c','start','',url]]]
      : process.platform==='darwin' ? [['open',[url]]] : [['xdg-open',[url]]];
  for(const [program,args] of candidates){
    try{
      const test=spawnSync('which',[program],{stdio:'ignore'});
      // Windows command lookup does not use `which`; try spawn directly there.
      if(process.platform!=='win32' && test.status!==0)continue;
      const p=spawn(program,args,{stdio:'ignore',detached:true});
      p.on('error',()=>console.log('Open the dashboard manually: '+url));
      p.unref();
      return;
    }catch{}
  }
  console.log('Open '+url+' in your Windows browser.');
};
let exiting=false;
const clean=()=>{if(exiting)return;exiting=true;for(const p of children){try{p.kill('SIGTERM');}catch{}}process.exit(0);};
process.on('SIGINT',clean);process.on('SIGTERM',clean);
try{
  for(const dir of ['node_modules','frontend/node_modules'])if(!fs.existsSync(path.join(ROOT,dir)))throw Error(`Missing ${dir}. First install: npm install; npm --prefix frontend install`);
  console.log('\nQuantumGuard AI — Local Demo Launcher (one window)\n');
  if(!fs.existsSync('demo/local-credentials.json')){console.log('Creating demo-only keys...');await onetime('setup');}
  if(!fs.existsSync('artifacts/contracts/QuantumGuardWallet.sol/QuantumGuardWallet.json'))await onetime('compile');
  let nodeStarted=false;
  try{const id=await rpc('eth_chainId');if(id!=='0x7a69')throw Error('Port 8545 is running a non-Hardhat network');console.log('Reusing existing Hardhat Local node.');}
  catch(e){if(e.message?.includes('non-Hardhat'))throw e;console.log('Starting Hardhat node...');command('node');nodeStarted=true;}
  await waitRpc();
  let deployed=false;
  try{
    const dep=JSON.parse(fs.readFileSync('frontend/public/deployment.json','utf8'));
    const code=await rpc('eth_getCode',[dep.walletAddress,'latest']);
    deployed=dep.chainId===31337 && !!code && code!=='0x';
  }catch{}
  if(!deployed){console.log('Deploying demo contracts...');await onetime('deploy');}
  else console.log('Existing deployed local vault detected; preserving its state.');
  console.log('Starting local Ollama agent API. If Ollama is not installed, Attack Lab still works.');command('agent');
  console.log('Starting browser UI...');command('web');
  for(let i=0;i<40;i++){if(await isUp('http://127.0.0.1:5173'))break;await delay(500);}
  openBrowser();
  console.log('\nReady. Operate all demo scenarios in the browser. Keep this window open.\nUI: http://127.0.0.1:5173\nOllama: ollama pull qwen3:8b (first time only)\nClose this window to stop demo services.\n');
}catch(e){console.error('\nSTARTUP FAILED:',e.message);console.error('See docs/FIRST_STEPS_WSL2.md (WSL2) or docs/FIRST_STEPS_WINDOWS.md (Windows).');process.exitCode=1;}
