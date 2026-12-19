/** Local-only, password-encrypted backup for TEST credentials. Web Crypto native APIs. */
const enc=new TextEncoder();const dec=new TextDecoder();
const b64=b=>btoa(String.fromCharCode(...new Uint8Array(b)));
const un64=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0));
const iterations=310000;
async function makeKey(password,salt){
  const material=await crypto.subtle.importKey('raw',enc.encode(password),'PBKDF2',false,['deriveKey']);
  return crypto.subtle.deriveKey({name:'PBKDF2',hash:'SHA-256',salt,iterations},material,{name:'AES-GCM',length:256},false,['encrypt','decrypt']);
}
export async function encryptCredentials(doc,password){
  if(typeof password!=='string'||password.length<12)throw Error('Use a password with at least 12 characters');
  const salt=crypto.getRandomValues(new Uint8Array(16));const iv=crypto.getRandomValues(new Uint8Array(12));
  const key=await makeKey(password,salt);
  const bytes=enc.encode(JSON.stringify(doc));
  const encrypted=await crypto.subtle.encrypt({name:'AES-GCM',iv},key,bytes);
  return {format:'QuantumGuard-AES256GCM-Backup',version:1,kdf:'PBKDF2-SHA256',iterations,cipher:'AES-256-GCM',salt:b64(salt),iv:b64(iv),ciphertext:b64(encrypted)};
}
export function validateBackupEnvelope(b){
  if(!b||b.format!=='QuantumGuard-AES256GCM-Backup'||b.version!==1||b.kdf!=='PBKDF2-SHA256'||b.iterations!==iterations||b.cipher!=='AES-256-GCM')return false;
  if(typeof b.salt!=='string'||typeof b.iv!=='string'||typeof b.ciphertext!=='string'||b.ciphertext.length>1000000)return false;
  try{return un64(b.salt).length===16&&un64(b.iv).length===12&&un64(b.ciphertext).length>16;}catch{return false;}
}
export async function decryptCredentials(b,password){
  if(!validateBackupEnvelope(b))throw Error('Invalid encrypted backup');
  const key=await makeKey(password,un64(b.salt));
  try{
    const plaintext=await crypto.subtle.decrypt({name:'AES-GCM',iv:un64(b.iv)},key,un64(b.ciphertext));
    return JSON.parse(dec.decode(plaintext));
  }catch{throw Error('Wrong password or corrupted encrypted file');}
}
